const { z } = require('zod');

const orderItemSchema = z.object({
  sku: z.string().min(1, 'SKU é obrigatório'),
  quantity: z.number().int().positive('Quantidade deve ser um inteiro positivo')
});

const simulateOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'Informe pelo menos um item')
});

const createOrderSchema = z.object({
  customer_name: z.string().min(2, 'Razão social / nome obrigatório'),
  customer_document: z.string().min(11, 'CNPJ/CPF obrigatório'),
  customer_email: z.string().email('E-mail inválido'),
  items: z.array(orderItemSchema).min(1, 'Informe pelo menos um item')
});

module.exports = { simulateOrderSchema, createOrderSchema };