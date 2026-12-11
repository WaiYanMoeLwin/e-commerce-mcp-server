import { z } from 'zod';

// The backend returns password hashes, bank and tax details, so only the fields listed here may pass through
export const SupplierSchema = z.object({
    _id: z.string(),
    username: z.string(),
    role: z.string(),
    partnerName: z.string().nullish(),
    contactName: z.string().nullish(),
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
    email: z.string().nullish(),
    phoneNumberCode: z.string().nullish(),
    phoneNumber: z.string().nullish(),
    branch: z.object({
        _id: z.string(),
        name: z.string().nullish(),
    }).nullish(),
    isActive: z.boolean().nullish(),
    createdAt: z.string().nullish(),
});

export const SupplierDetailsSchema = SupplierSchema.extend({
    address: z.string().nullish(),
    subDistrict: z.string().nullish(),
    district: z.string().nullish(),
    province: z.string().nullish(),
    postalCode: z.string().nullish(),
    pos: z.array(z.object({
        _id: z.string(),
        name: z.string().nullish(),
        inPos: z.boolean(),
    })).nullish(),
});
