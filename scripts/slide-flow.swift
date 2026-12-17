import Foundation
import Vision

// Read only the submitted scan. Vision runs locally, without uploading image bytes.
let data = FileHandle.standardInput.readDataToEndOfFile()
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages = ["zh-Hans", "en-US"]
request.usesLanguageCorrection = true
let handler = VNImageRequestHandler(data: data, options: [:])
try handler.perform([request])
struct Line: Encodable {
    let text: String
    let x: Double
    let y: Double
    let height: Double
    let confidence: Float
}
let lines = (request.results ?? []).compactMap { region -> Line? in
    guard let candidate = region.topCandidates(1).first else { return nil }
    let box = region.boundingBox
    return Line(text: candidate.string, x: box.midX, y: 1-box.midY,
                height: box.height, confidence: candidate.confidence)
}
FileHandle.standardOutput.write(try JSONEncoder().encode(lines))
