const { z } = require('zod');

const createPaymentSchema = z.object({
  order_id: z.string().min(1, 'order_id é obrigatório'),
  method: z.enum(['PIX', 'BOLETO', 'CARD'], {
    errorMap: () => ({ message: 'method deve ser PIX, BOLETO ou CARD' })
  })
});

module.exports = { createPaymentSchema };