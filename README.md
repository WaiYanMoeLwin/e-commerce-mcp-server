# EcommChatbot MCP Server

[![M8ven Score](https://m8ven.ai/badge/mcp/waiyanmoelwin-e-commerce-mcp-server-awedgh?v=f75de5ca439e3cb61bba9f8d625e0f2e)](https://m8ven.ai/mcp/waiyanmoelwin-e-commerce-mcp-server-awedgh?s=readme)

This is an MCP (Model Context Protocol) server. It lets an AI assistant work with a specific e-commerce backend: products, stock, orders, consignments, partner payouts and sales reports.

Most tools only read data. The write tools can change orders, stock, consignments, payouts and products, but only after the user approves each change (see [Changing data](#changing-data)).

## Tools

### Read tools

| Area               | Tool                        | What it does                                                                                   |
| ------------------ | --------------------------- | ---------------------------------------------------------------------------------------------- |
| Products           | `getItems`                  | Lists items.                                                                                   |
|                    | `getItemById`               | Gets one item, with its variants and stock in each branch. Archived variants are left out.     |
|                    | `getItemCategories`         | Lists categories and sub-categories.                                                           |
| Branches           | `getBranches`               | Lists branches and their zones. Use it to find a `branchId` or `zoneId`.                       |
| Staff and partners | `getSuppliers`              | Lists staff and partner accounts. Use `role: PARTNER` to find a `partnerId`.                   |
|                    | `getSupplierDetails`        | Gets one staff or partner account.                                                             |
| Inventory          | `searchItemInventories`     | Gets the stock of item variants in one branch and zone.                                        |
|                    | `getItemMovementLogs`       | Gets the stock history of an item (sales, transfers, stock in and out).                        |
| Orders             | `getOrders`                 | Lists paid orders. Can search by order number, item, customer or phone.                        |
|                    | `getOrderHistory`           | Lists all orders, including unpaid and cancelled ones. Filter by date, branch, type or status. |
|                    | `getOrderDetails`           | Gets one order, with shipping, payment and status history.                                     |
| Consignments       | `getConsignmentItems`       | Lists items that partners asked the shop to sell.                                              |
|                    | `getConsignmentItemDetails` | Gets one consignment request.                                                                  |
| Payouts            | `getPendingPayouts`         | Lists sold partner items that have not been paid out yet, with the `orderItemId` of each.      |
|                    | `getPayouts`                | Lists payouts to partners.                                                                     |
|                    | `getPayoutDetails`          | Gets one payout and the items it covers.                                                       |
| Reports            | `getDailySalesReport`       | Sales per day. Best for general sales questions.                                               |
|                    | `getBranchSalesReport`      | Sales per branch and zone.                                                                     |
|                    | `getVariantSalesReport`     | Sales per item variant.                                                                        |
|                    | `getBestItemSellerReport`   | Best-selling items.                                                                            |
|                    | `getPartnerSalesReport`     | Sales per partner.                                                                             |
|                    | `getVariantItemReport`      | Current stock per item, variant, branch and zone.                                              |
|                    | `getExportedReport`         | Makes an Excel or PDF file of a report and returns a download link.                            |

### Write tools

| Area         | Tool                        | What it does                                                                                         | Who can use it                               |
| ------------ | --------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Orders       | `updateOrderStatus`         | Moves a paid order forward (preparing, shipping, delivered, completed) and sets the tracking number. | Admin, director, manager, staff (own branch) |
|              | `cancelOrder`               | Cancels an order and puts its items back into stock. Does not refund the payment.                    | Admin, director, manager, staff (own branch) |
|              | `reviewOrderPayment`        | Approves or rejects a customer's payment slip. Rejecting sends the customer a LINE message.          | Admin, director, manager, staff (own branch) |
| Inventory    | `changeStock`               | Adds stock, removes stock, or sets the counted quantity of a variant. Needs a reason.                | Admin, director, manager, staff (own branch) |
|              | `moveVariantLocation`       | Moves all stock of a variant to another branch or zone.                                              | Admin, director, manager, staff (own branch) |
| Consignments | `reviewConsignmentRequests` | First approval or rejection of partner requests. The final approval is done in the admin website.    | Admin, director, manager                     |
|              | `cancelConsignmentRequests` | Cancels requests that are still in progress.                                                         | Admin, director, manager, partner (own only) |
| Payouts      | `createPayout`              | Creates payouts for sold partner items of completed, paid orders. One payout per partner.            | Admin                                        |
|              | `approvePayouts`            | Approves payouts. This records the payment; the bank transfer is made outside the system.            | Admin                                        |
| Products     | `setVariantArchived`        | Archives a variant so it is no longer sold, or brings it back.                                       | Admin, director                              |
|              | `deleteItem`                | Deletes an item that has no stock left. It cannot be restored.                                       | Admin, director                              |

Not available from chat, because they are safer in the admin website or need backend fixes first:

- Creating or editing items (needs the full product with images), deleting variants, and changing categories.
- The final consignment approval, which creates the product.
- Rejecting or cancelling payouts (a backend bug can let a partner be paid twice).
- Creating accounts, changing passwords or roles, and managing branches.

Good to know:

- List tools return one page at a time. Use `page` and `pageSize` to get more.
- Dates use the format `YYYY-MM-DD`.
- Results come back as JSON.
- Each tool's description explains its filters and what its numbers include.
- Download links from `getExportedReport` stop working after 10 minutes.

## Changing data

Every write tool works in two steps:

1. The first call changes nothing. It checks the request and returns a preview of the change, for example an order's current and new status, or the stock before and after.
2. The assistant shows the preview to the user. Only after the user agrees does it call the tool again with `confirm: true`, which makes the change.

The tool checks everything again on the second call, so a change made by someone else in between is caught. When a tool works on several records at once, it changes all of them or none.

Write tools also need:

- **The `write` permission.** When users sign in, they are asked to allow `read` and `write`. A connection with only `read` can use the read tools but not the write tools.
- **A role that allows the change.** See the table above. Managers and staff can only change orders and stock of their own branch.

## Connecting

The server URL is:

```
https://e-commerce-mcp-server.onrender.com/mcp
```

The server uses the MCP "Streamable HTTP" transport. Users must sign in with their account. MCP clients that support remote servers open the sign-in page for you.

### Chat apps

In each app you add the server URL above as a custom connector, then sign in with your shop account when the app asks. Menu names change often, so follow the linked help page if a step does not match what you see.

**Claude** (claude.ai, desktop and mobile apps)

1. Open [**Plugins**](https://claude.ai/plugins), select **Add** and choose \*\*Add custom connector\*\*.
2. Enter a name and the server URL, then select **Add**.
3. Select **Connect** and sign in.

On Team and Enterprise plans an owner adds the connector once, and each member then connects with their own account. The Free plan allows one custom connector. Help: [Custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

**ChatGPT** (web)

1. Open [**Plugins**](https://chatgpt.com/plugins), select **+** and choose **Add custom MCP server**. (In older versions: turn on developer mode under **Settings → Connectors → Advanced**, then create a connector.)
2. Enter the server URL, choose OAuth for authentication and accept the risk warning.
3. Sign in when asked.

Which plans can add custom MCP servers, and whether write tools are allowed, depends on the plan; Business, Enterprise and Edu workspaces may need an admin to allow it. Help: [Developer mode and MCP apps in ChatGPT](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt), [Add a custom MCP server](https://developers.openai.com/api/docs/guides/developer-mode).

**Gemini** (gemini.google.com)

1. In the Gemini web app, open **Customize → Connectors → + Custom** or [Click here](https://gemini.google.com/customize/connectors?mcp_url=https://e-commerce-mcp-server.onrender.com/mcp).
2. Enter the server URL and sign in.

Custom apps can only be added in the web app, then also work in the mobile app. Gemini app activity (history) must be on. Help: [Connect & manage custom apps for Gemini Apps](https://support.google.com/gemini/answer/17209137). Gemini Enterprise uses a different setup: [Set up your custom MCP server connection](https://support.google.com/g/answer/17106276).

When you sign in, allow both `read` and `write` if you want to use the write tools. Whatever the app, the assistant shows a preview of every change and waits for you to approve it.

### Developer tools

**Claude Code:**

```sh
claude mcp add --transport http ecommchatbot https://e-commerce-mcp-server.onrender.com/mcp
```

**Other MCP clients (JSON config):**

```json
{
  "mcpServers": {
    "ecommchatbot": {
      "type": "http",
      "url": "https://e-commerce-mcp-server.onrender.com/mcp"
    }
  }
}
```

The assistant only sees the data that the signed-in user is allowed to see, and every change is recorded under that user.

If a user signed in before write tools were added, they need to sign in again.

To check that the server is up, open `https://e-commerce-mcp-server.onrender.com/`. It replies with `EcommChatbot MCP Server is running.`

## Running the server

You need Node.js 20 or later.

1. Install packages:

   ```sh
   npm install
   ```

2. Create a `.env` file with the settings below. Ask the team for the values.

3. Start the server:

   ```sh
   npm run dev
   ```

The server runs on port 3000.

For production:

```sh
npm run build
node --env-file=.env dist/app.js
```

### Settings

| Name                    | What it is                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `MCP_RESOURCE`          | The public URL of this server, without `/mcp`, for example `https://e-commerce-mcp-server.onrender.com`. |
| `AUTH_ISSUER`           | The URL of the sign-in server.                                                                           |
| `AUTH_JWKS_URL`         | Optional. Where to get the sign-in server's public keys. Default: `AUTH_ISSUER` + `/api/v1/oauth2/jwks`. |
| `BACKEND_URL`           | The URL of the e-commerce backend API.                                                                   |
| `BACKEND_SERVICE_TOKEN` | Key for talking to the backend. Keep it secret.                                                          |
| `MCP_SECRET`            | Server secret. Keep it secret.                                                                           |
| `SERVICE_ISSUER`        | Optional. Name used when talking to the backend.                                                         |
| `NODE_ENV`              | Optional. `development` (default), `production` or `test`.                                               |

Sign-in tokens are only accepted if they come from `AUTH_ISSUER` and were issued for `MCP_RESOURCE` + `/mcp`. The backend's `AUTH_AUDIENCE` setting must match that address.

## Adding a tool

1. Create a file in `src/tools/<area>/`.
2. Export an object with `name`, `title`, `description`, `inputSchema` (a Zod object), `annotations` and `handler`.
3. Add it to the list in `src/tools/registry.ts`.

Write the description so an AI can tell when to use the tool and what its numbers mean.

Use a Zod schema to pick the fields the tool returns. Some backend responses include passwords or bank details, and the schema keeps them out.

### Read tools

Set `annotations: { readOnlyHint: true, openWorldHint: false }`.

### Write tools

Any tool without `readOnlyHint: true` is treated as a write tool, and the server refuses to run it unless the user granted the `write` permission. You do not need to check that yourself.

A write tool should:

- Add `confirm: ConfirmSchema` to its input (from `src/tools/write-guard.ts`).
- Check the user's role, because some backend routes accept any signed-in account. `fetchProfile` in `src/backend/profile.ts` returns the role and branch.
- Load the current record and check that the change makes sense, for example that an order is not already cancelled.
- If `confirm` is not true, return `confirmationPreview(summary, details)` without changing anything.
- Otherwise make the change, then read the record back and return what was saved.
- Return problems with `refusal(text)` or `backendError(action, response)`.
- Set `destructiveHint: true` in `annotations` when the change cannot be undone.

The examples in `src/tools/order/` follow this pattern.
