import Foundation
import Vision
import ImageIO
import NaturalLanguage
import Darwin

private let port: UInt16 = UInt16(ProcessInfo.processInfo.environment["EPISODE_WORDS_PORT"] ?? "") ?? 8765
private let maximumBody = 12 * 1024 * 1024
func respond(_ client: Int32, status: String, body: Data, type: String = "application/json") {
    var header = "HTTP/1.1 \(status)\r\n"
    header += "Content-Type: \(type); charset=utf-8\r\n"
    header += "Content-Length: \(body.count)\r\n"
    header += "Access-Control-Allow-Origin: *\r\n"
    header += "Access-Control-Allow-Methods: POST, OPTIONS, GET\r\n"
    header += "Access-Control-Allow-Headers: Content-Type\r\n"
    header += "Connection: close\r\n\r\n"
    let packet = Data(header.utf8) + body
    packet.withUnsafeBytes { bytes in
        guard let base = bytes.baseAddress else { return }
        var sent = 0
        while sent < bytes.count {
            let n = Darwin.send(client, base.advanced(by: sent), bytes.count - sent, 0)
            if n <= 0 { break }
            sent += n
        }
    }
}

func json(_ value: [String: Any]) -> Data {
    (try? JSONSerialization.data(withJSONObject: value)) ?? Data("{}".utf8)
}

func recognize(_ png: Data) throws -> [String] {
    guard let source = CGImageSourceCreateWithData(png as CFData, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw NSError(domain: "OCR", code: 1, userInfo: [NSLocalizedDescriptionKey: "无法读取截图"])
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    request.usesLanguageCorrection = true
    try VNImageRequestHandler(cgImage: image).perform([request])
    return (request.results ?? [])
        .sorted { $0.boundingBox.midY > $1.boundingBox.midY }
        .compactMap { $0.topCandidates(1).first?.string }
}

func partOfSpeech(_ text: String, context: String) -> String {
    let term = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !term.isEmpty else { return "" }
    let words = term.split(whereSeparator: { !$0.isLetter && $0 != "'" })
    if words.count > 1 { return "phr." }
    let sentence = context.localizedCaseInsensitiveContains(term) ? context : term
    let tagger = NLTagger(tagSchemes: [.lexicalClass])
    tagger.string = sentence
    let range = sentence.startIndex..<sentence.endIndex
    tagger.setLanguage(.english, range: range)
    var result = ""
    tagger.enumerateTags(in: range, unit: .word, scheme: .lexicalClass,
                         options: [.omitWhitespace, .omitPunctuation]) { tag, tokenRange in
        if sentence[tokenRange].lowercased() != term.lowercased() { return true }
        switch tag {
        case .noun: result = "n."
        case .verb: result = "v."
        case .adjective: result = "adj."
        case .adverb: result = "adv."
        case .pronoun: result = "pron."
        case .preposition: result = "prep."
        case .conjunction: result = "conj."
        case .interjection: result = "int."
        case .determiner: result = "det."
        default: result = ""
        }
        return false
    }
    return result
}

func simplifiedChinese(_ text: String) -> String {
    text.applyingTransform(StringTransform("Traditional-Simplified"), reverse: false) ?? text
}

func handle(_ client: Int32) {
    defer { Darwin.close(client) }
    var data = Data()
    var chunk = [UInt8](repeating: 0, count: 65536)
    var headerEnd: Range<Data.Index>?
    while headerEnd == nil && data.count < 65536 {
        let n = Darwin.recv(client, &chunk, chunk.count, 0)
        if n <= 0 { return }
        data.append(contentsOf: chunk[..<n])
        headerEnd = data.range(of: Data("\r\n\r\n".utf8))
    }
    guard let split = headerEnd,
          let header = String(data: data[..<split.lowerBound], encoding: .utf8) else {
        respond(client, status: "400 Bad Request", body: json(["error": "invalid headers"]))
        return
    }
    let firstLine = header.components(separatedBy: "\r\n").first ?? ""
    if firstLine.hasPrefix("OPTIONS ") {
        respond(client, status: "204 No Content", body: Data())
        return
    }
    if firstLine.hasPrefix("GET /health ") {
        respond(client, status: "200 OK", body: json(["ok": true]))
        return
    }
    let isOCR = firstLine.hasPrefix("POST /ocr ")
    let isPOS = firstLine.hasPrefix("POST /pos ")
    let isSimplify = firstLine.hasPrefix("POST /simplify ")
    guard isOCR || isPOS || isSimplify else {
        respond(client, status: "404 Not Found", body: json(["error": "not found"]))
        return
    }
    if isSimplify {
        let originLine = header.components(separatedBy: "\r\n").first { $0.lowercased().hasPrefix("origin:") }
        let origin = originLine?.split(separator: ":", maxSplits: 1).last?.trimmingCharacters(in: .whitespaces) ?? ""
        if !origin.isEmpty && !origin.hasPrefix("chrome-extension://") {
            respond(client, status: "403 Forbidden", body: json(["error": "only the Chrome extension may request simplified text"]))
            return
        }
    }
    let lengthLine = header.components(separatedBy: "\r\n").first { $0.lowercased().hasPrefix("content-length:") }
    let length = Int(lengthLine?.split(separator: ":", maxSplits: 1).last?.trimmingCharacters(in: .whitespaces) ?? "") ?? -1
    guard length > 0 && length <= maximumBody else {
        respond(client, status: "413 Payload Too Large", body: json(["error": "invalid body length"]))
        return
    }
    var body = Data(data[split.upperBound...])
    while body.count < length {
        let n = Darwin.recv(client, &chunk, min(chunk.count, length - body.count), 0)
        if n <= 0 { return }
        body.append(contentsOf: chunk[..<n])
    }
    do {
        guard let object = try JSONSerialization.jsonObject(with: body) as? [String: Any] else {
            throw NSError(domain: "OCR", code: 2, userInfo: [NSLocalizedDescriptionKey: "截图数据无效"])
        }
        if isSimplify {
            let texts = object["texts"] as? [String] ?? []
            respond(client, status: "200 OK", body: json(["texts": texts.map(simplifiedChinese)]))
        } else if isPOS {
            let term = object["text"] as? String ?? ""
            let context = object["context"] as? String ?? ""
            respond(client, status: "200 OK", body: json(["pos": partOfSpeech(term, context: context)]))
        } else {
            guard let encoded = object["image"] as? String,
                  let png = Data(base64Encoded: encoded) else {
                throw NSError(domain: "OCR", code: 2, userInfo: [NSLocalizedDescriptionKey: "截图数据无效"])
            }
            respond(client, status: "200 OK", body: json(["lines": try recognize(png)]))
        }
    } catch {
        respond(client, status: "400 Bad Request", body: json(["error": error.localizedDescription]))
    }
}

let server = Darwin.socket(AF_INET, SOCK_STREAM, 0)
guard server >= 0 else { fatalError("无法创建网络服务") }
var yes: Int32 = 1
setsockopt(server, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))
var address = sockaddr_in()
address.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
address.sin_family = sa_family_t(AF_INET)
address.sin_port = port.bigEndian
address.sin_addr = in_addr(s_addr: in_addr_t(0x7f000001).bigEndian)
let bound = withUnsafePointer(to: &address) {
    $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.bind(server, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
    }
}
guard bound == 0, Darwin.listen(server, 8) == 0 else { fatalError("端口 \(port) 不可用") }
print("本机字幕识别已启动：http://127.0.0.1:\(port)/health")
fflush(stdout)
while true {
    let client = Darwin.accept(server, nil, nil)
    if client >= 0 { handle(client) }
}
