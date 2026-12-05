const { z } = require('zod');

const webhookEventSchema = z.object({
  event_id: z.string().min(3, 'event_id é obrigatório para idempotência'),
  event_type: z.enum([
    'payment.approved',
    'payment.paid',
    'payment.failed',
    'payment.declined',
    'payment.canceled',
    'payment.refunded'
  ]),
  payment_id: z.string().optional(),
  external_payment_id: z.string().optional(),
  status: z.string().optional()
}).refine((data) => Boolean(data.payment_id || data.external_payment_id), {
  message: 'Informe payment_id ou external_payment_id'
});

module.exports = { webhookEventSchema };