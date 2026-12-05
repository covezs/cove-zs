# Grok Playground

A privacy-friendly browser playground for the official [xAI Grok API](https://docs.x.ai/docs/models). Paste your own API key, pick a current Grok model, and stream a chat reply. The page is a static site: your key stays in the browser and is sent only to `https://api.x.ai`.

**Live demo:** https://fast-plateau-7qjvuag.tmp.now

That address is a temporary Vercel deployment of this site. Claim it into your Vercel account to keep it online. It does not use any existing domain.

Built with Grok.

## Run locally

You need Node.js 22 or newer.

```bash
git clone https://github.com/covezs/cove-zs.git
cd cove-zs
npm install
npm run dev
```

Open `http://localhost:5173`.

Other commands:

```bash
npm test
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`. There are no environment variables and no server to configure.

To publish on Vercel, import this repository as a new project and leave the framework as Vite. The included `vercel.json` sets the build and a content security policy that allows the browser to call `https://api.x.ai`. Do not attach an existing domain. For GitHub Pages on `https://covezs.github.io/cove-zs/`, build with `BASE_PATH=/cove-zs/`.

## How the API key is stored

- The key lives in page memory while the tab is open.
- By default it is also saved in `sessionStorage`, which this browser clears when the tab closes.
- If you check **Remember on this device**, it is saved in `localStorage` instead and kept after you close the tab.
- **Forget key** deletes it from both places.
- The conversation itself is kept in memory only. Refreshing the page clears it.
- Sending a message calls `POST https://api.x.ai/v1/chat/completions` from the browser, with the key in the `Authorization` header. This project does not receive the key, and it does not proxy the request.

Create a key at [console.x.ai](https://console.x.ai). The model list follows the public xAI text catalog (`grok-4.7` and the other current Grok text IDs). You can also type a model ID. If that model is retired or not enabled for your key, the page shows the API’s error and you can switch.

## License

[MIT](LICENSE)

## 中文简介

这是一个在浏览器里直接调用 xAI Grok API 的静态小工具。API 密钥只保存在你的浏览器里（默认 `sessionStorage`，勾选后改为 `localStorage`），聊天请求直接发往 `https://api.x.ai`，不会经过本项目的服务器。本地运行：安装 Node.js 22 后执行 `npm install` 和 `npm run dev`。在线演示：https://fast-plateau-7qjvuag.tmp.now （临时地址，需要在 Vercel 账户中认领后才能长期保留）。本项目使用 Grok 编写。
