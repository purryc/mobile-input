// Read a screenshot on stdin. Return transparent, tightly cropped subjects and their contours.
import Foundation
import Vision
import CoreImage
import ImageIO
import AppKit

struct Subject: Encodable {
    var png: String
    var width: Int
    var height: Int
    var outline: String
}

func outline(of image: CIImage, width: Int, height: Int, context: CIContext) throws -> String {
    let white = CIImage(color: .white).cropped(to: image.extent)
    let black = CIImage(color: .black).cropped(to: image.extent)
    let binary = white.applyingFilter("CIBlendWithAlphaMask", parameters: [
        kCIInputMaskImageKey: image, kCIInputBackgroundImageKey: black
    ])
    guard let mask = context.createCGImage(binary, from: image.extent) else {return ""}
    let request = VNDetectContoursRequest()
    request.detectsDarkOnLight = false
    try VNImageRequestHandler(cgImage: mask).perform([request])
    var parts: [String] = []
    for contour in request.results?.first?.topLevelContours ?? [] {
        let points = try contour.polygonApproximation(epsilon: 0.004).normalizedPoints
        guard points.count >= 3 else {continue}
        for (i, point) in points.enumerated() {
            parts.append("\(i == 0 ? "M" : "L")\(Int(point.x * Float(width))),\(Int((1-point.y) * Float(height)))")
        }
        parts.append("Z")
    }
    return parts.joined()
}

func detect() throws -> [Subject] {
    let data = FileHandle.standardInput.readDataToEndOfFile()
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let input = CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 1280
          ] as CFDictionary) else {throw CocoaError(.fileReadCorruptFile)}
    let handler = VNImageRequestHandler(cgImage: input)
    let request = VNGenerateForegroundInstanceMaskRequest()
    try handler.perform([request])
    guard let observation = request.results?.first else {return []}
    let context = CIContext()
    return try observation.allInstances.map { index in
        let pixels = try observation.generateMaskedImage(ofInstances: IndexSet(integer: index),
            from: handler, croppedToInstancesExtent: true)
        let image = CIImage(cvPixelBuffer: pixels)
        // Give contour detection a black margin on every side of the cropped subject.
        let padded = image.composited(over: CIImage(color: .clear).cropped(to: image.extent.insetBy(dx: -3, dy: -3)))
        guard let bitmap = context.createCGImage(padded, from: padded.extent),
              let png = NSBitmapImageRep(cgImage: bitmap).representation(using: .png, properties: [:])
        else {throw CocoaError(.fileReadCorruptFile)}
        let path = try outline(of: padded, width: bitmap.width, height: bitmap.height, context: context)
        return Subject(png: "data:image/png;base64," + png.base64EncodedString(), width: bitmap.width,
                       height: bitmap.height, outline: path)
    }.filter { !$0.outline.isEmpty }
}

do {
    FileHandle.standardOutput.write(try JSONEncoder().encode(detect()))
} catch {
    FileHandle.standardError.write(Data(error.localizedDescription.utf8))
    exit(1)
}
