import { z } from 'zod';

const OrderItemSchema = z.object({
    itemId: z.string(),
    variantId: z.string().nullish(),
    name: z.string().nullish(),
    sku: z.string().nullish(),
    variantLabelTh: z.string().nullish(),
    variantLabelEn: z.string().nullish(),
    qty: z.number(),
    unitPrice: z.number(),
});

export const OrderSchema = z.object({
    _id: z.string(),
    orderNo: z.string().nullish(),
    status: z.string(),
    issueStatus: z.string().nullish(),
    orderType: z.string().nullish(),
    orderDate: z.string().nullish(),
    branchId: z.string().nullish(),
    branch: z.object({ name: z.string().nullish() }).nullish(),
    pos: z.object({ name: z.string().nullish() }).nullish(),
    seller: z.object({
        firstName: z.string().nullish(),
        lastName: z.string().nullish(),
    }).nullish(),
    shippingAddress: z.object({
        name: z.string().nullish(),
        phoneNumber: z.string().nullish(),
    }).nullish(),
    shipping: z.object({
        shippingMethod: z.string().nullish(),
        shippingTrackingNumber: z.string().nullish(),
    }).nullish(),
    payment: z.object({
        method: z.string().nullish(),
        status: z.string().nullish(),
    }).nullish(),
    items: z.array(OrderItemSchema).nullish(),
    summary: z.object({
        subtotal: z.number().nullish(),
        discount: z.number().nullish(),
        discountType: z.string().nullish(),
        shippingFee: z.number().nullish(),
        totalNetPrice: z.number().nullish(),
    }).nullish(),
});

export const OrderDetailsSchema = OrderSchema.extend({
    remark: z.string().nullish(),
    shippingAddress: z.object({
        name: z.string().nullish(),
        phoneNumber: z.string().nullish(),
        address: z.string().nullish(),
        subDistrict: z.string().nullish(),
        district: z.string().nullish(),
        province: z.string().nullish(),
        postalCode: z.string().nullish(),
    }).nullish(),
    shipping: z.object({
        shippingMethod: z.string().nullish(),
        shippingTrackingNumber: z.string().nullish(),
        shippingDate: z.string().nullish(),
        expectedDeliveryStartDate: z.string().nullish(),
        expectedDeliveryEndDate: z.string().nullish(),
        deliveryDate: z.string().nullish(),
        receivedDate: z.string().nullish(),
    }).nullish(),
    payment: z.object({
        method: z.string().nullish(),
        status: z.string().nullish(),
        amount: z.number().nullish(),
        paymentDate: z.string().nullish(),
        approveDate: z.string().nullish(),
        rejectDate: z.string().nullish(),
        rejectTopic: z.string().nullish(),
        rejectDescription: z.string().nullish(),
    }).nullish(),
    statusTimeline: z.array(z.object({
        type: z.string().nullish(),
        status: z.string().nullish(),
        date: z.string().nullish(),
    })).nullish(),
    issueDate: z.string().nullish(),
    issueTopic: z.string().nullish(),
    issueDescription: z.string().nullish(),
    cancelDate: z.string().nullish(),
    cancelTopic: z.string().nullish(),
    cancelDescription: z.string().nullish(),
});
