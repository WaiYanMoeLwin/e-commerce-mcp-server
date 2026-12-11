import { z } from 'zod';

// The backend returns the partner's bank and tax details, so only the fields listed here may pass through
export const ConsignmentItemSchema = z.object({
    _id: z.string(),
    requestNo: z.string(),
    type: z.string(),
    status: z.string(),
    partner: z.object({
        _id: z.string(),
        partnerName: z.string().nullish(),
        contactName: z.string().nullish(),
    }).nullish(),
    item: z.object({
        nameTh: z.string().nullish(),
        nameEn: z.string().nullish(),
        itemCategoryId: z.object({
            _id: z.string(),
            nameTh: z.string().nullish(),
            nameEn: z.string().nullish(),
        }).nullish(),
    }),
    createdItemId: z.string().nullish(),
    submitDate: z.string().nullish(),
    createdAt: z.string(),
    updatedAt: z.string(),
});

const StaffSchema = z.object({
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
}).nullish();

export const ConsignmentItemDetailsSchema = ConsignmentItemSchema.extend({
    item: ConsignmentItemSchema.shape.item.extend({
        descriptionTh: z.string().nullish(),
        descriptionEn: z.string().nullish(),
        sku: z.string().nullish(),
        cost: z.number().nullish(),
        initPrice: z.number().nullish(),
        tags: z.array(z.string()).nullish(),
        coverUrl: z.string().nullish(),
        variants: z.array(z.object({
            axis1Th: z.string().nullish(),
            axis1En: z.string().nullish(),
            axis2Th: z.string().nullish(),
            axis2En: z.string().nullish(),
            sku: z.string().nullish(),
            barcode: z.string().nullish(),
            price: z.number().nullish(),
            cost: z.number().nullish(),
            quantity: z.number().nullish(),
        })).nullish(),
    }),
    shipping: z.object({
        shippingMethod: z.string().nullish(),
        shippingTrackingNumber: z.string().nullish(),
        shippingDate: z.string().nullish(),
        expectedDeliveryStartDate: z.string().nullish(),
        expectedDeliveryEndDate: z.string().nullish(),
        deliveryDate: z.string().nullish(),
        receivedDate: z.string().nullish(),
        receivedNote: z.string().nullish(),
    }).nullish(),
    firstApprovedBy: StaffSchema,
    firstApprovedAt: z.string().nullish(),
    secondApprovedBy: StaffSchema,
    secondApprovedAt: z.string().nullish(),
    rejectBy: StaffSchema,
    rejectAt: z.string().nullish(),
    rejectReason: z.string().nullish(),
    rejectTopic: z.string().nullish(),
    rejectDescription: z.string().nullish(),
    cancelBy: StaffSchema,
    cancelAt: z.string().nullish(),
    cancelTopic: z.string().nullish(),
    cancelDescription: z.string().nullish(),
});
