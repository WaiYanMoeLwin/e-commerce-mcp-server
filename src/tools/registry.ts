import { getBranches } from '@/tools/branch/get-branches.js';
import { getConsignmentItemDetails } from '@/tools/consignment/get-consignment-item-details.js';
import { getConsignmentItems } from '@/tools/consignment/get-consignment-items.js';
import { cancelConsignmentRequests } from '@/tools/consignment/cancel-consignment-requests.js';
import { reviewConsignmentRequests } from '@/tools/consignment/review-consignment-requests.js';
import { getItemMovementLogs } from '@/tools/inventory/get-item-movement-logs.js';
import { searchItemInventories } from '@/tools/inventory/search-item-inventories.js';
import { changeStock } from '@/tools/inventory/change-stock.js';
import { moveVariantLocation } from '@/tools/inventory/move-variant-location.js';
import { getOrderDetails } from '@/tools/order/get-order-details.js';
import { getOrderHistory } from '@/tools/order/get-order-history.js';
import { getOrders } from '@/tools/order/get-orders.js';
import { cancelOrder } from '@/tools/order/cancel-order.js';
import { reviewOrderPayment } from '@/tools/order/review-order-payment.js';
import { updateOrderStatus } from '@/tools/order/update-order-status.js';
import { getPayoutDetails } from '@/tools/payout/get-payout-details.js';
import { approvePayouts } from '@/tools/payout/approve-payouts.js';
import { createPayout } from '@/tools/payout/create-payout.js';
import { getPayouts } from '@/tools/payout/get-payouts.js';
import { getPendingPayouts } from '@/tools/payout/get-pending-payouts.js';
import { getItemCategories } from '@/tools/product-categories/get-item-categories.js';
import { getItemById } from '@/tools/product/get-item-by-id.js';
import { getItems } from '@/tools/product/get-items.js';
import { deleteItem } from '@/tools/product/delete-item.js';
import { setVariantArchived } from '@/tools/product/set-variant-archived.js';
import { getBestItemSellerReport } from '@/tools/report/get-best-item-seller-report.js';
import { getBranchSalesReport } from '@/tools/report/get-branch-sales-report.js';
import { getDailySalesReport } from '@/tools/report/get-daily-sales-report.js';
import { getExportedReport } from '@/tools/report/get-exported-report.js';
import { getPartnerSalesReport } from '@/tools/report/get-partner-sales-report.js';
import { getVariantItemReport } from '@/tools/report/get-variant-item-report.js';
import { getVariantSalesReport } from '@/tools/report/get-variant-sales-report.js';
import { getSupplierDetails } from '@/tools/supplier/get-supplier-details.js';
import { getSuppliers } from '@/tools/supplier/get-suppliers.js';

export const tools = [
    // Product management tools
    getItems,
    getItemById,
    setVariantArchived,
    deleteItem,

    // Product Category management tools
    getItemCategories,

    // Branch tools
    getBranches,

    // Supplier tools
    getSuppliers,
    getSupplierDetails,

    // Inventory management tools
    getItemMovementLogs,
    searchItemInventories,
    changeStock,
    moveVariantLocation,

    // Order management tools
    getOrders,
    getOrderDetails,
    getOrderHistory,
    updateOrderStatus,
    cancelOrder,
    reviewOrderPayment,

    // Consignment item tools
    getConsignmentItems,
    getConsignmentItemDetails,
    reviewConsignmentRequests,
    cancelConsignmentRequests,

    // Payout tools
    getPendingPayouts,
    getPayouts,
    getPayoutDetails,
    createPayout,
    approvePayouts,

    // Reporting tools
    getDailySalesReport,
    getVariantSalesReport,
    getBranchSalesReport,
    getBestItemSellerReport,
    getPartnerSalesReport,
    getVariantItemReport,
    getExportedReport,
]