# CodeAtlas (Tiếng Việt)

> Biến codebase thành graph truy vấn được cho AI agents.

CodeAtlas index repository vào KuzuDB và expose MCP tools để truy vấn ngữ cảnh code theo intent, session và ranking.

## Bạn sẽ có gì

- Index code thành graph (Tree-sitter)
- Truy vấn hybrid: intent + ranking + session memory
- Auto context compression để AI đọc nhanh
- MCP server cho Claude Code / Cursor / OpenCode
- Quản lý nhiều repo đã index

## Khái niệm chính

- Intent: `DEBUG`, `FEATURE_DEVELOPMENT`, `REFACTOR`, `EXPLORATION`
- Ranking: confidence, semantic similarity, recency, centrality, session relevance
- Compression: function-level, cluster-level, path-level

## Cài đặt

### Từ source (khuyến nghị hiện tại)

```bash
git clone https://github.com/vinaco/code-atlas.git
cd code-atlas
npm install
npm run build
npm link
```

Yêu cầu: Node.js >= 18.

## Bắt đầu nhanh

### 1) Index repo

```bash
code-atlas analyze /absolute/path/to/your-repo
```

### 2) Kiểm tra repo đã index

```bash
code-atlas list
```

### 3) Chạy MCP server

```bash
code-atlas mcp
```

Khi chạy thành công, process sẽ giữ mở để nhận request qua stdio.

## CLI hiện có

```bash
code-atlas analyze /path/to/repo
code-atlas list
code-atlas status
code-atlas mcp

# Khởi tạo workflow cho AI provider (cursor, opencode)
code-atlas init --provider cursor
code-atlas init --provider opencode

# Options
code-atlas init --provider cursor --force   # ghi đè file rules có sẵn
code-atlas init --provider cursor --dry-run  # xem trước không ghi
```

## Tích hợp MCP

Thêm vào config MCP:

```json
{
  "mcpServers": {
    "code-atlas": {
      "command": "code-atlas",
      "args": ["mcp"]
    }
  }
}
```

## Hướng dẫn dùng với Cursor

### 1) Cấu hình MCP trong Cursor

Thêm `code-atlas` vào cấu hình MCP của Cursor (như JSON ở trên).

### 2) Index repo trước khi hỏi

```bash
code-atlas analyze /absolute/path/to/repo
```

### 3) Chạy MCP server

```bash
code-atlas mcp
```

### 4) Verify nhanh

- Chạy `code-atlas list` để chắc repo đã được index.
- Trong Cursor chat, yêu cầu agent dùng tool `list_repos` hoặc `query`.

### 5) Workflow khuyến nghị trong Cursor

1. Bắt đầu task bằng `auto_context` để lấy bức tranh tổng quan.
2. Đào sâu bằng `query` + `context`.
3. Trước khi sửa lớn, chạy `impact`.
4. Khi review thay đổi, chạy `detect_changes`.

## Câu lệnh / prompt mẫu (copy-paste)

### CLI mẫu

```bash
# Index repo
code-atlas analyze /Users/you/workspace/my-repo

# Liệt kê repo đã index
code-atlas list

# Chạy MCP server
code-atlas mcp
```

### Prompt mẫu trong Cursor (dùng MCP tools)

- "Dùng `auto_context` với `sessionId: \"cursor-auth\"`, `focus: \"login error in AuthService\"`, `repo: \"/Users/you/workspace/my-repo\"`."
- "Dùng `query` tìm `refresh token` trong repo trên, `limit: 10`, `sessionId: \"cursor-auth\"`."
- "Dùng `context` cho symbol `AuthService.login` để lấy incoming/outgoing nodes."
- "Dùng `impact` cho `AuthService.login` với `maxDepth: 3`."
- "Dùng `detect_changes` để liệt kê phần code thay đổi và node bị ảnh hưởng."
- "Dùng `rename` đổi `OldServiceName` thành `NewServiceName` và trả về danh sách vị trí bị tác động."

### Playbook theo tình huống

- **Debug bug production**
  1) `auto_context` → 2) `query` → 3) `context` → 4) `impact`
- **Làm feature mới**
  1) `query` pattern cũ → 2) `auto_context` theo module → 3) `impact` trước khi merge
- **Refactor an toàn**
  1) `query` + `context` gom references → 2) `rename` → 3) `impact` validate downstream
- **Onboard codebase mới**
  1) `analyze` → 2) `query` theo domain (`auth`, `db`, `queue`, `api`) → 3) `auto_context` cho từng subsystem

## MCP tools

- `query`: truy vấn symbol với hybrid ranking
- `auto_context`: tự detect intent + trả context nén
- `context`: lấy incoming/outgoing context của symbol
- `impact`: phân tích ảnh hưởng lan truyền
- `detect_changes`: phát hiện thay đổi gần đây
- `rename`: hỗ trợ rename an toàn
- `cypher`: chạy raw Cypher
- `list_repos`: liệt kê repo đã index

## Use case thực tế

### 1) Debug production nhanh

- `query` theo lỗi/function
- `context` để xem call graph gần
- `impact` trước khi vá

Kết quả: thấy chuỗi ảnh hưởng trước khi sửa.

### 2) Làm feature mới an toàn

- `query` tìm pattern tương tự
- `auto_context` để lấy ngữ cảnh module liên quan
- `impact` để ước lượng blast radius

Kết quả: triển khai nhanh, bám kiến trúc sẵn có.

### 3) Refactor ít rủi ro

- `query` + `context` gom reference
- `rename` để đổi tên có kiểm soát
- `impact` xác nhận downstream

Kết quả: giảm miss reference ẩn.

### 4) Review thay đổi gần đây

- `detect_changes` lấy vùng thay đổi
- `auto_context` nén vùng ảnh hưởng
- `context` đào sâu node rủi ro cao

Kết quả: review có cấu trúc trong vài phút.

### 5) Onboard repo mới

- `analyze` để index
- dùng `query` theo domain (`auth`, `db`, `queue`, `api`)
- `auto_context` để có snapshot kiến trúc

Kết quả: nắm hệ thống nhanh hơn đáng kể.

## Workflow hằng ngày (gợi ý)

1. `code-atlas analyze /repo` sau thay đổi lớn
2. giữ `code-atlas mcp` chạy trong phiên làm việc
3. dùng `auto_context` khi khám phá/debug
4. dùng `impact` trước refactor lớn

## Đường dẫn dữ liệu

- Registry: `~/.code-atlas/registry.json`
- Graph data: `~/.code-atlas/graph/*`

## Troubleshooting

### `analyze` lỗi schema/parser Kuzu

- Build lại: `npm run build`
- Dùng absolute path khi `analyze`
- Nếu đổi schema, cân nhắc clean graph local

### `mcp` vẫn in placeholder

- Build lại sau khi pull code mới: `npm run build`
- chạy trực tiếp để verify: `node dist/cli/index.js mcp`

### MCP client không kết nối được

- Kiểm tra `command/args` trong config
- đảm bảo process `code-atlas mcp` đang chạy

## Dev

```bash
npm run build
npm test
```

## License

MIT
