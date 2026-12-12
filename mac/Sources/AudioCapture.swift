import Accelerate
import AudioToolbox
import CoreAudio
import Foundation

/// Holds the most recent mono samples. Written by the audio thread, read by the render loop.
final class SampleRing {
    private var buffer: [Float]
    private var writeIndex = 0
    private var written = 0
    private let lock = NSLock()

    init(capacity: Int) {
        buffer = [Float](repeating: 0, count: capacity)
    }

    func append(_ samples: UnsafePointer<Float>, count: Int) {
        lock.lock()
        defer { lock.unlock() }
        let capacity = buffer.count
        var source = samples
        var remaining = count
        written += count
        if remaining > capacity {
            source += remaining - capacity
            remaining = capacity
        }
        for i in 0..<remaining {
            buffer[writeIndex] = source[i]
            writeIndex += 1
            if writeIndex == capacity { writeIndex = 0 }
        }
    }

    /// Returns the samples written since `cursor` (at most the ring's capacity), oldest first, and moves `cursor` on.
    func read(since cursor: inout Int) -> [Float] {
        lock.lock()
        defer { lock.unlock() }
        let capacity = buffer.count
        let n = min(written - cursor, capacity)
        cursor = written
        guard n > 0 else { return [] }
        var out = [Float](repeating: 0, count: n)
        var index = (writeIndex - n + capacity) % capacity
        for i in 0..<n {
            out[i] = buffer[index]
            index += 1
            if index == capacity { index = 0 }
        }
        return out
    }

    /// Fills `out` with the newest `out.count` samples, oldest first.
    func latest(into out: inout [Float]) {
        lock.lock()
        defer { lock.unlock() }
        let capacity = buffer.count
        let n = min(out.count, capacity)
        var index = (writeIndex - n + capacity) % capacity
        for i in 0..<n {
            out[i] = buffer[index]
            index += 1
            if index == capacity { index = 0 }
        }
    }
}

enum CaptureError: LocalizedError {
    case coreAudio(String, OSStatus)
    case unsupportedFormat

    var errorDescription: String? {
        switch self {
        case .coreAudio(let step, let status): return "\(step) failed (Core Audio error \(status))"
        case .unsupportedFormat: return "the system audio tap is not 32-bit float audio"
        }
    }
}

/// Captures everything the Mac is playing through a Core Audio process tap (macOS 14.2+).
/// This needs only the "System Audio Recording Only" permission: no screen access is involved.
///
/// A tap cannot be read directly. It is attached to a private aggregate device, clocked by the
/// current output device, and that aggregate device is read like any input device.
final class SystemAudioCapture {
    /// Sample rate of the captured audio. Set from the tap's format when capture starts.
    static var sampleRate = 48_000

    private let ring: SampleRing
    private let queue = DispatchQueue(label: "webviz.audio", qos: .userInteractive)
    private var tapID = AudioObjectID(kAudioObjectUnknown)
    private var aggregateID = AudioObjectID(kAudioObjectUnknown)
    private var procID: AudioDeviceIOProcID?
    private var mono = [Float](repeating: 0, count: 4096)
    private var listening = false

    /// Frames delivered so far. If this climbs while every sample is zero, macOS is withholding the audio (no permission).
    private(set) var framesReceived = 0

    /// Called if capture cannot be re-established after the output device changes.
    var onStop: ((Error) -> Void)?

    init(ring: SampleRing) {
        self.ring = ring
    }

    func start() throws {
        try queue.sync { try setUp() }
        guard !listening else { return }
        listening = true
        // Follow the output device: plugging in headphones replaces the device the tap is clocked by.
        var address = Self.address(kAudioHardwarePropertyDefaultOutputDevice)
        AudioObjectAddPropertyListenerBlock(AudioObjectID(kAudioObjectSystemObject), &address, queue) { [weak self] _, _ in
            guard let self else { return }
            self.tearDown()
            do { try self.setUp() } catch { self.onStop?(error) }
        }
    }

    private static func address(_ selector: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
        AudioObjectPropertyAddress(mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    }

    private func check(_ status: OSStatus, _ step: String) throws {
        guard status == noErr else { throw CaptureError.coreAudio(step, status) }
    }

    private func defaultOutputUID() throws -> String {
        var address = Self.address(kAudioHardwarePropertyDefaultOutputDevice)
        var device = AudioObjectID(kAudioObjectUnknown)
        var size = UInt32(MemoryLayout<AudioObjectID>.size)
        try check(AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, &device), "finding the output device")

        address = Self.address(kAudioDevicePropertyDeviceUID)
        var uid: Unmanaged<CFString>?
        size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
        try check(AudioObjectGetPropertyData(device, &address, 0, nil, &size, &uid), "reading the output device")
        guard let uid else { throw CaptureError.coreAudio("reading the output device", -1) }
        return uid.takeRetainedValue() as String
    }

    private func setUp() throws {
        // A tap on the mix of every process, left audible, visible only to this process.
        let description = CATapDescription(stereoGlobalTapButExcludeProcesses: [])
        description.uuid = UUID()
        description.name = "webviz"
        description.isPrivate = true
        description.muteBehavior = .unmuted
        try check(AudioHardwareCreateProcessTap(description, &tapID), "creating the system audio tap")

        var address = Self.address(kAudioTapPropertyFormat)
        var format = AudioStreamBasicDescription()
        var size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
        try check(AudioObjectGetPropertyData(tapID, &address, 0, nil, &size, &format), "reading the tap format")
        guard format.mFormatID == kAudioFormatLinearPCM,
              format.mFormatFlags & kAudioFormatFlagIsFloat != 0,
              format.mBitsPerChannel == 32
        else { throw CaptureError.unsupportedFormat }
        if format.mSampleRate > 0 { Self.sampleRate = Int(format.mSampleRate) }

        let outputUID = try defaultOutputUID()
        let aggregate: [String: Any] = [
            kAudioAggregateDeviceNameKey: "webviz",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceMainSubDeviceKey: outputUID,
            kAudioAggregateDeviceIsPrivateKey: true,
            kAudioAggregateDeviceIsStackedKey: false,
            kAudioAggregateDeviceTapAutoStartKey: true,
            kAudioAggregateDeviceSubDeviceListKey: [[kAudioSubDeviceUIDKey: outputUID]],
            kAudioAggregateDeviceTapListKey: [[
                kAudioSubTapDriftCompensationKey: true,
                kAudioSubTapUIDKey: description.uuid.uuidString,
            ]],
        ]
        try check(AudioHardwareCreateAggregateDevice(aggregate as CFDictionary, &aggregateID), "creating the capture device")

        try check(AudioDeviceCreateIOProcIDWithBlock(&procID, aggregateID, queue) { [weak self] _, input, _, _, _ in
            self?.consume(input)
        }, "attaching to the capture device")
        try check(AudioDeviceStart(aggregateID, procID), "starting capture")
    }

    private func tearDown() {
        if aggregateID != kAudioObjectUnknown {
            if let procID {
                AudioDeviceStop(aggregateID, procID)
                AudioDeviceDestroyIOProcID(aggregateID, procID)
            }
            AudioHardwareDestroyAggregateDevice(aggregateID)
        }
        if tapID != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tapID) }
        procID = nil
        aggregateID = AudioObjectID(kAudioObjectUnknown)
        tapID = AudioObjectID(kAudioObjectUnknown)
    }

    /// Mixes whatever channel layout arrives down to mono and stores it.
    private func consume(_ input: UnsafePointer<AudioBufferList>) {
        let list = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input))
        var frames = Int.max
        var channelTotal = 0
        for buffer in list {
            let channels = Int(buffer.mNumberChannels)
            guard channels > 0, buffer.mData != nil else { continue }
            frames = min(frames, Int(buffer.mDataByteSize) / MemoryLayout<Float>.size / channels)
            channelTotal += channels
        }
        guard channelTotal > 0, frames > 0, frames != Int.max else { return }
        framesReceived += frames
        if mono.count < frames { mono = [Float](repeating: 0, count: frames) }

        for frame in 0..<frames { mono[frame] = 0 }
        for buffer in list {
            let channels = Int(buffer.mNumberChannels)
            guard channels > 0, let data = buffer.mData else { continue }
            let samples = data.assumingMemoryBound(to: Float.self)
            for frame in 0..<frames {
                var sum: Float = 0
                for channel in 0..<channels { sum += samples[frame * channels + channel] }
                mono[frame] += sum
            }
        }
        let scale = 1 / Float(channelTotal)
        for frame in 0..<frames { mono[frame] *= scale }
        mono.withUnsafeBufferPointer { ring.append($0.baseAddress!, count: frames) }
    }
}
