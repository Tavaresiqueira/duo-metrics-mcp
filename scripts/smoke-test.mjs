import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const username = process.env.DUOLINGO_USERNAME || "joaopedros572669";
const userId = process.env.DUOLINGO_USER_ID || "955434155472097";

const transport = new StdioClientTransport({
  command: "node",
  args: ["dist/index.js"],
  env: {
    ...process.env,
    DUOLINGO_USERNAME: username,
    DUOLINGO_USER_ID: userId,
  },
});

const client = new Client({ name: "duo-metrics-smoke-test", version: "0.1.0" });
await client.connect(transport);

const tools = await client.listTools();
console.log("Tools:", tools.tools.map((tool) => tool.name).join(", "));

const publicProfile = await client.callTool({
  name: "duolingo_get_public_profile",
  arguments: { username },
});
console.log("Public profile result:");
console.log(JSON.stringify(publicProfile, null, 2));

const todayStatus = await client.callTool({
  name: "duolingo_today_status",
  arguments: {},
});
console.log("Today status result:");
console.log(JSON.stringify(todayStatus, null, 2));

await client.close();
