# EcommChatbot MCP Server

This is an MCP (Model Context Protocol) server. It lets an AI assistant read data from a specific e-commerce backend: products, stock, orders, consignments, partner payouts and sales reports.

All tools only read data. None of them change anything.

## Tools

| Area               | Tool                        | What it does                                                                                   |
| ------------------ | --------------------------- | ---------------------------------------------------------------------------------------------- |
| Products           | `getItems`                  | Lists items.                                                                                   |
|                    | `getItemById`               | Gets one item, with its variants and stock in each branch.                                     |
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
| Payouts            | `getPendingPayouts`         | Lists sold partner items that have not been paid out yet.                                      |
|                    | `getPayouts`                | Lists payouts to partners.                                                                     |
|                    | `getPayoutDetails`          | Gets one payout and the items it covers.                                                       |
| Reports            | `getDailySalesReport`       | Sales per day. Best for general sales questions.                                               |
|                    | `getBranchSalesReport`      | Sales per branch and zone.                                                                     |
|                    | `getVariantSalesReport`     | Sales per item variant.                                                                        |
|                    | `getBestItemSellerReport`   | Best-selling items.                                                                            |
|                    | `getPartnerSalesReport`     | Sales per partner.                                                                             |
|                    | `getVariantItemReport`      | Current stock per item, variant, branch and zone.                                              |
|                    | `getExportedReport`         | Makes an Excel or PDF file of a report and returns a download link.                            |

Good to know:

- List tools return one page at a time. Use `page` and `pageSize` to get more.
- Dates use the format `YYYY-MM-DD`.
- Results come back as JSON.
- Each tool's description explains its filters and what its numbers include.
- Download links from `getExportedReport` stop working after 10 minutes.

## Connecting

The server URL is:

```
https://e-commerce-mcp-server.onrender.com/mcp
```

The server uses the MCP "Streamable HTTP" transport. Users must sign in with their account. MCP clients that support remote servers open the sign-in page for you.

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

The assistant only sees the data that the signed-in user is allowed to see.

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

| Name                    | What it is                                                 |
| ----------------------- | ---------------------------------------------------------- |
| `MCP_RESOURCE`          | The public URL of this server.                             |
| `AUTH_ISSUER`           | The URL of the sign-in server.                             |
| `BACKEND_URL`           | The URL of the e-commerce backend API.                     |
| `BACKEND_SERVICE_TOKEN` | Key for talking to the backend. Keep it secret.            |
| `MCP_SECRET`            | Server secret. Keep it secret.                             |
| `SERVICE_ISSUER`        | Optional. Name used when talking to the backend.           |
| `NODE_ENV`              | Optional. `development` (default), `production` or `test`. |

## Adding a tool

1. Create a file in `src/tools/<area>/`.
2. Export an object with `name`, `title`, `description`, `inputSchema` (a Zod object) and `handler`.
3. Add it to the list in `src/tools/registry.ts`.

Write the description so an AI can tell when to use the tool and what its numbers mean.
