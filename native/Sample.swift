import AppKit

let width = 1200, height = 1550
let paper = NSImage(size: NSSize(width: width, height: height))
let font = NSFont(name: "PingFangSC-Regular", size: 33) ?? .systemFont(ofSize: 33)
func text(_ value: String, _ x: CGFloat, _ y: CGFloat, size: CGFloat = 33, bold: Bool = false, color: NSColor = NSColor(white: 0.16, alpha: 1)) {
    let face = bold ? NSFont.systemFont(ofSize: size, weight: .semibold) : NSFont(name: font.fontName, size: size) ?? font
    (value as NSString).draw(at: NSPoint(x: x, y: CGFloat(height) - y - size * 1.4), withAttributes: [.font: face, .foregroundColor: color])
}
func line(_ x1: CGFloat, _ y1: CGFloat, _ x2: CGFloat, _ y2: CGFloat, color: NSColor, width: CGFloat) {
    let path = NSBezierPath()
    path.move(to: NSPoint(x: x1, y: CGFloat(height) - y1))
    path.line(to: NSPoint(x: x2, y: CGFloat(height) - y2))
    path.lineWidth = width
    path.lineCapStyle = .round
    color.setStroke()
    path.stroke()
}
func mark(_ y: CGFloat, x: CGFloat = 80) {
    let red = NSColor(red: 0.81, green: 0.13, blue: 0.17, alpha: 1)
    line(x, y, x + 31, y + 28, color: red, width: 7)
    line(x + 29, y - 4, x + 4, y + 32, color: red, width: 7)
}
paper.lockFocus()
NSColor(white: 0.991, alpha: 1).setFill()
NSBezierPath(rect: NSRect(x: 0, y: 0, width: width, height: height)).fill()
let blank = CommandLine.arguments.contains("--blank")
if blank || CommandLine.arguments.contains("--review") {
    let red = NSColor(red: 0.79, green: 0.11, blue: 0.14, alpha: 1)
    text(blank ? "数学练习 · 空白试卷" : "数学练习 · 批改标记示例", 275, 60, size: 55, bold: true)
    text("模拟试卷 · 脱敏演示", 450, 139, size: 28)
    text("一、基础练习", 140, 193, size: 35, bold: true)
    text("二、综合练习", 140, 790, size: 35, bold: true)
    let questions = [
        ("6. 5 个 6 相加，可以写成什么乘法？", "这个算式中，6 表示什么？", "答：5 × 6 = 30，6 表示份数。"),
        ("7. 哪一个算式的结果是 42？", "A. 6 × 7    B. 7 × 7", "学生作答：B"),
        ("8. 最小的两位数比最大的两位数", "小多少？请写出算式。", "答：99 + 10 = 109"),
        ("9. 比较两个分数的大小。", "A. 2/5 大    B. 3/5 大", "学生作答：A"),
        ("10. 计算：4 × (18 − 6) =", "", "答：48"),
        ("11. 计算：3.5 + 2.8 =", "", "答：6.3"),
    ]
    let offsets: [CGFloat] = [250, 430, 610, 850, 1030, 1210]
    for (question, y) in zip(questions, offsets) {
        text(question.0, 155, y, size: 29)
        text(question.1, 170, y + 51, size: 28)
        if !blank {
            text(question.2, 170, y + 94, size: 25, color: NSColor(white: 0.33, alpha: 1))
        }
        line(157, y + 145, 1055, y + 145, color: NSColor(white: 0.87, alpha: 1), width: 1)
    }
    if !blank {
        mark(323, x: 860)
        line(897, 548, 934, 510, color: red, width: 7)
        text("-2", 925, 925, size: 42, bold: true, color: red)
        line(836, 1107, 855, 1131, color: red, width: 7)
        line(855, 1131, 912, 1081, color: red, width: 7)
        mark(1470, x: 840)
    }
    text("班小秘 · 模拟试卷", 464, 1415, size: 24, color: NSColor(white: 0.40, alpha: 1))
} else {
    text("五年级数学随堂练习", 326, 76, size: 57, bold: true)
    text("班级：五年级二班      姓名：林小宇", 313, 175, size: 31)
    line(130, 245, 1070, 245, color: NSColor(white: 0.72, alpha: 1), width: 2)
    let questions = [
        ("1. 计算：3.5 + 2.8 =", "答：6.3"),
        ("2. 长方形的长为 12 厘米，宽为 4 厘米，求它的周长。", "答：(12 + 4) × 2 = 32（厘米）"),
        ("3. 篮球有 24 个，足球比篮球多 8 个。足球有多少个？", "答：24 − 8 = 16（个）"),
        ("4. 计算：4 × (18 − 6) =", "答：48"),
        ("5. 商店有 4 箱苹果，每箱 18 个，卖出 25 个，还剩多少个？", "答：18 × 4 + 25 = 97（个）"),
        ("6. 比较两个分数的大小：2/5 和 3/5。", "答：2/5 小于 3/5"),
    ]
    for (index, question) in questions.enumerated() {
        let y = CGFloat(305 + index * 188)
        text(question.0, 140, y)
        text(question.1, 157, y + 60, size: 30, color: NSColor(white: 0.35, alpha: 1))
        line(150, y + 120, 1050, y + 120, color: NSColor(white: 0.86, alpha: 1), width: 2)
        if [2, 4].contains(index) { mark(y + 52, x: 930) }
    }
    text("班小秘 · 模拟试卷", 468, 1458, size: 26, color: NSColor(white: 0.54, alpha: 1))
}
paper.unlockFocus()
if let tiff = paper.tiffRepresentation, let image = NSBitmapImageRep(data: tiff),
   let png = image.representation(using: .png, properties: [:]) {
    try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
}
