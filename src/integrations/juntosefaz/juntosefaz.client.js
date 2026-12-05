const { v4: uuidv4 } = require('uuid');
const env = require('../../config/env');

function mapGatewayError(responseStatus, data) {
  const gatewayCode = data.error || 'gateway_error';
  const statusMap = {
    401: {
      statusCode: 502,
      message: 'Falha de autenticação com o gateway Juntos Se Faz (invalid_token).'
    },
    422: {
      statusCode: 422,
      message: 'Parâmetro ou valor rejeitado pelo gateway Juntos Se Faz (invalid_amount).'
    },
    429: {
      statusCode: 429,
      message: 'Limite de requisições do gateway Juntos Se Faz excedido.'
    },
    503: {
      statusCode: 503,
      message: 'Ambiente sandbox do gateway Juntos Se Faz indisponível (sandbox_unavailable).'
    }
  };
  const mapped = statusMap[responseStatus];
  const err = new Error(
    mapped
      ? mapped.message
      : `Erro na API Juntos Se Faz (HTTP ${responseStatus}): ${gatewayCode}`
  );
  err.statusCode = mapped ? mapped.statusCode : 502;
  err.code = String(gatewayCode).toUpperCase();
  return err;
}

async function createGatewayCharge({ orderId, amountCents, method, description, customerEmail }) {
  const baseUrl = env.juntosefaz.baseUrl.replace(/\/$/, '');
  const apiKey = env.juntosefaz.apiKey;
  const normalizedMethod = String(method || 'PIX').toLowerCase();
  const amountBRL = Number((amountCents / 100).toFixed(2));

  if (!apiKey) {
    const fakeExternalId = `payments_mock_${uuidv4().slice(0, 8)}`;
    return {
      external_id: fakeExternalId,
      status: 'pending',
      environment: 'staging',
      simulated: true,
      pix_code:
        normalizedMethod === 'pix'
          ? `SIMULATED_PIX_NOT_PAYABLE_${fakeExternalId}`
          : null,
      boleto_line:
        normalizedMethod === 'boleto'
          ? '34191.79001 01043.510047 91020.150008 8 99990000129450'
          : null,
      raw: {
        mocked: true,
        reference: orderId,
        order_id: orderId,
        amount: amountBRL,
        currency: 'BRL',
        method: normalizedMethod
      }
    };
  }

  const response = await fetch(`${baseUrl}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      amount: amountBRL,
      currency: 'BRL',
      reference: orderId,
      order_id: orderId,
      method: normalizedMethod,
      description,
      email: customerEmail
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw mapGatewayError(response.status, data);
  }

  return {
    external_id: data.id || `payments_${uuidv4().slice(0, 8)}`,
    status: data.status || 'pending',
    environment: data.environment || 'staging',
    simulated: Boolean(data.simulated ?? true),
    pix_code: data.pix_code || null,
    boleto_line: data.boleto_line || null,
    raw: data
  };
}

async function getGatewayPayment(externalId, reference) {
  const baseUrl = env.juntosefaz.baseUrl.replace(/\/$/, '');
  const apiKey = env.juntosefaz.apiKey;

  if (!apiKey) {
    return {
      id: externalId,
      type: 'payments',
      status: 'pending',
      reference: reference || null,
      environment: 'staging',
      simulated: true
    };
  }

  const query = reference ? `?reference=${encodeURIComponent(reference)}` : '';
  const response = await fetch(`${baseUrl}/payments/${encodeURIComponent(externalId)}${query}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw mapGatewayError(response.status, data);
  }

  return data;
}

async function transitionGatewayPayment(externalId, action, reason = 'conciliacao_api') {
  const allowedActions = {
    approve: 'approve',
    cancel: 'cancel'
  };
  const targetAction = allowedActions[action];
  if (!targetAction) {
    const err = new Error(`Ação de gateway não suportada: ${action}`);
    err.statusCode = 400;
    err.code = 'UNSUPPORTED_GATEWAY_ACTION';
    throw err;
  }

  const baseUrl = env.juntosefaz.baseUrl.replace(/\/$/, '');
  const apiKey = env.juntosefaz.apiKey;

  if (!apiKey) {
    return {
      id: externalId,
      type: 'payments',
      status: targetAction === 'approve' ? 'approved' : 'cancelled',
      reason,
      environment: 'staging',
      simulated: true
    };
  }

  const response = await fetch(
    `${baseUrl}/payments/${encodeURIComponent(externalId)}/${targetAction}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ reason })
    }
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw mapGatewayError(response.status, data);
  }

  return data;
}

async function createGatewayRefund({
  externalPaymentId,
  amountCents,
  reason = 'Estorno solicitado via API'
}) {
  const baseUrl = env.juntosefaz.baseUrl.replace(/\/$/, '');
  const apiKey = env.juntosefaz.apiKey;
  const amountBRL = Number((amountCents / 100).toFixed(2));

  if (!apiKey) {
    return {
      id: `ref_mock_${uuidv4().slice(0, 8)}`,
      payment_id: externalPaymentId,
      amount: amountBRL,
      currency: 'BRL',
      reason,
      status: 'pending',
      environment: 'staging',
      simulated: true
    };
  }

  const response = await fetch(`${baseUrl}/refunds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      payment_id: externalPaymentId,
      amount: amountBRL,
      currency: 'BRL',
      reason
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw mapGatewayError(response.status, data);
  }

  return data;
}

module.exports = {
  createGatewayCharge,
  getGatewayPayment,
  transitionGatewayPayment,
  createGatewayRefund
};