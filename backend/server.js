const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const axios = require('axios');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// --- Configuration ---------------------------------------------------------

const app = express();
const PORT = process.env.PORT || 4000;

const COLIVRY_API_BASE_URL =
  process.env.COLIVRY_API_BASE_URL || 'https://www.colivry.co/api/v1';
const COLIVRY_ACCESS_TOKEN = process.env.COLIVRY_ACCESS_TOKEN || '';

const GOODDELIVERY_FORM_URL =
  process.env.GOODDELIVERY_FORM_URL ||
  'https://gooddelivery.ma/is-admin/inc/ramassage.php';

// Optional JSON API (if GoodDelivery exposes one)
const GOODDELIVERY_API_BASE_URL =
  process.env.GOODDELIVERY_API_BASE_URL || 'https://api.gooddelivery.com/api/v1';

// GoodDelivery credentials (optional, for future authenticated calls)
const GOODDELIVERY_API_KEY = process.env.GOODDELIVERY_API_KEY || '';
const GOODDELIVERY_SECRET_KEY = process.env.GOODDELIVERY_SECRET_KEY || '';

// Youdel Configuration
const YOUDEL_API_BASE_URL =
  process.env.YOUDEL_API_BASE_URL || 'https://clients.youdel.ma';
const YOUDEL_API_KEY = process.env.YOUDEL_API_KEY || '';
const YOUDEL_API_ID = process.env.YOUDEL_API_ID || '';
const YOUDEL_PICKUP_ADD_URL = `${YOUDEL_API_BASE_URL}/pickup-request?action=add`;
const YOUDEL_PICKUP_JSON_URL = `${YOUDEL_API_BASE_URL}/pickup-request?action=json`;

// --- Middlewares -----------------------------------------------------------

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Serve static frontend (indexer.html / monitor.html etc.)
app.use(express.static(path.join(__dirname, '..')));

// --- In-memory monitoring state -------------------------------------------

const syncRuns = [];
const MAX_RUNS = 100;

function recordRun(entry) {
  const enriched = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  syncRuns.unshift(enriched);
  if (syncRuns.length > MAX_RUNS) syncRuns.length = MAX_RUNS;
  // Return the actual object in the array so updates are reflected
  return enriched;
}

// --- Helpers ---------------------------------------------------------------

const colivryClient = axios.create({
  baseURL: COLIVRY_API_BASE_URL,
  timeout: 15000,
});

colivryClient.interceptors.request.use((config) => {
  if (COLIVRY_ACCESS_TOKEN) {
    config.headers.Authorization = `Bearer ${COLIVRY_ACCESS_TOKEN}`;
  } else {
    console.warn('[Colivry Client] WARNING: No access token configured');
  }
  config.headers.Accept = 'application/json';
  return config;
});

// Log response errors for debugging
colivryClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('[Colivry API Error]', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message,
    });
    return Promise.reject(error);
  }
);

function normaliseOrder(order) {
  return {
    idIntern: order.key,
    product: order.article_name || order.articleName || '',
    quantity: order.quantity || 1,
    price: order.price || 0,
    city:
      order.city?.city_name ||
      order.city?.name ||
      order.city ||
      '',
    address: order.address || '',
    phone: order.phone || '',
    clientName:
      order.client?.full_name ||
      [order.client?.first_name, order.client?.last_name]
        .filter(Boolean)
        .join(' ') ||
      order.recipient_name ||
      '',
    remark: order.remark || '-',
  };
}

/**
 * Map Colivry order → GoodDelivery form payload.
 * Format based on actual GoodDelivery API request:
 * id=0&client=287&fullname=TEST&phone=0600000000&code2=CLV0000000&city=Casablanca&address=TEST&product=%2Ctest&qty=%2C1&price=100&note=TEST+DEV&change=0&openpackage=0&express=0&action=addramassage
 * 
 * Note: product and qty are comma-prefixed (",product" becomes "%2Cproduct" when URL encoded)
 */
function mapToGoodDeliveryForm(order) {
  const o = normaliseOrder(order);

  // Product and qty must be comma-prefixed for GoodDelivery format
  // Single item: ",product" -> URL encoded as "%2Cproduct"
  // Multiple items: ",product1,product2" -> URL encoded as "%2Cproduct1%2Cproduct2"
  const productFormatted = o.product ? `,${o.product}` : ',';
  const qtyFormatted = `,${String(o.quantity || 1)}`;

  return {
    id: '0', // 0 for new entries
    client: '287', // Client ID (TODO: make this configurable or extract from Colivry data)
    fullname: o.clientName || '', // Destinataire
    phone: o.phone || '', // Téléphone
    code2: o.idIntern || '', // ID Intern (Code d'envoi Colivry: CLV-*)
    city: o.city || '', // Ville
    address: o.address || '', // Adresse
    product: productFormatted, // Produit (comma-prefixed: ",product" -> %2Cproduct)
    qty: qtyFormatted, // Quantité (comma-prefixed: ",1" -> %2C1)
    price: String(o.price || 0), // Prix
    note: o.remark || '', // Note
    change: '0', // Change request
    openpackage: '0', // Open package
    express: '0', // Express delivery
    action: 'addramassage', // Action type (REQUIRED - tells GoodDelivery to add a ramassage)
  };
}

/**
 * Map Colivry order → Youdel form payload.
 * Based on Youdel API format from README_SYNC.md
 * Endpoint: POST https://clients.youdel.ma/pickup-request?action=add
 */
function mapToYoudelForm(order) {
  const o = normaliseOrder(order);

  return {
    // Youdel pickup request fields
    phone: o.phone || '',
    address: o.address || '',
    notes: o.remark || o.idIntern || '', // Notes or Colivry ID
    city: o.city || '',
    // Additional fields that might be needed
    code2: o.idIntern || '', // ID Intern (Code d'envoi Colivry: CLV-*)
    fullname: o.clientName || '',
    product: o.product || '',
    qty: String(o.quantity || 1),
    price: String(o.price || 0),
  };
}

async function postToGoodDelivery(formPayload) {
  // GoodDelivery expects classic form POST, not JSON.
  const params = new URLSearchParams();
  Object.entries(formPayload).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      params.append(k, v);
    }
  });

  // Log the actual URL-encoded string that will be sent
  const encodedPayload = params.toString();
  console.log('[GoodDelivery POST] Sending payload:', {
    url: GOODDELIVERY_FORM_URL,
    encodedString: encodedPayload.substring(0, 300), // First 300 chars to verify format
    fields: Object.fromEntries(params),
  });

  try {
    const res = await axios.post(GOODDELIVERY_FORM_URL, params.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 15000,
      validateStatus: (status) => status < 500, // Don't throw on 4xx, we'll handle it
    });

    console.log('[GoodDelivery POST] Response:', {
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers['content-type'],
      dataPreview: typeof res.data === 'string' 
        ? res.data.substring(0, 200) 
        : JSON.stringify(res.data).substring(0, 200),
    });

    // GoodDelivery might return HTML error pages or redirects
    // Check if response looks like HTML
    const contentType = res.headers['content-type'] || '';
    const isHTML = contentType.includes('text/html') || 
                   (typeof res.data === 'string' && res.data.trim().startsWith('<'));

    // Consider HTML responses as errors unless status is 200-299
    if (isHTML && (res.status < 200 || res.status >= 300)) {
      const errorMsg = typeof res.data === 'string' 
        ? res.data.substring(0, 500) 
        : 'HTML error response';
      console.error('[GoodDelivery] HTML error response:', {
        status: res.status,
        contentType,
        preview: errorMsg,
      });
      throw new Error(`GoodDelivery returned HTML error (${res.status}): ${errorMsg.substring(0, 100)}`);
    }

    if (isHTML) {
      console.warn('[GoodDelivery] Received HTML response (might be error page):', {
        status: res.status,
        contentType,
        dataPreview: String(res.data).substring(0, 200),
      });
    }

    // Also check for non-2xx status codes
    if (res.status < 200 || res.status >= 300) {
      const errorMsg = typeof res.data === 'string' 
        ? res.data.substring(0, 500) 
        : JSON.stringify(res.data);
      throw new Error(`GoodDelivery API error (${res.status}): ${errorMsg.substring(0, 200)}`);
    }

    return { 
      status: res.status, 
      data: res.data,
      isHTML,
    };
  } catch (error) {
    // Enhanced error logging
    console.error('[GoodDelivery POST Error]', {
      url: GOODDELIVERY_FORM_URL,
      payload: Object.fromEntries(params),
      status: error.response?.status,
      statusText: error.response?.statusText,
      headers: error.response?.headers,
      data: error.response?.data,
      message: error.message,
      code: error.code,
    });

    // Extract meaningful error message
    let errorMessage = error.message;
    if (error.response) {
      const data = error.response.data;
      if (typeof data === 'string') {
        // Try to extract error from HTML if it's an HTML error page
        const match = data.match(/<title[^>]*>([^<]+)<\/title>/i) || 
                     data.match(/<h1[^>]*>([^<]+)<\/h1>/i) ||
                     data.match(/error[^>]*>([^<]+)/i);
        if (match) {
          errorMessage = `GoodDelivery: ${match[1]}`;
        } else {
          errorMessage = `GoodDelivery HTTP ${error.response.status}: ${data.substring(0, 100)}`;
        }
      } else if (data && typeof data === 'object') {
        errorMessage = data.message || data.error || JSON.stringify(data);
      } else {
        errorMessage = `GoodDelivery HTTP ${error.response.status}: ${error.response.statusText}`;
      }
    }

    const enhancedError = new Error(errorMessage);
    enhancedError.response = error.response;
    enhancedError.status = error.response?.status;
    throw enhancedError;
  }
}

async function postToYoudel(formPayload) {
  // Youdel expects form POST to /pickup-request?action=add
  const params = new URLSearchParams();
  Object.entries(formPayload).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      params.append(k, v);
    }
  });

  // Add API authentication if available
  if (YOUDEL_API_KEY && YOUDEL_API_ID) {
    params.append('api_key', YOUDEL_API_KEY);
    params.append('api_id', YOUDEL_API_ID);
  }

  const encodedPayload = params.toString();
  console.log('[Youdel POST] Sending payload:', {
    url: YOUDEL_PICKUP_ADD_URL,
    encodedString: encodedPayload.substring(0, 300),
    fields: Object.fromEntries(params),
  });

  try {
    const res = await axios.post(YOUDEL_PICKUP_ADD_URL, params.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 15000,
      validateStatus: (status) => status < 500,
    });

    console.log('[Youdel POST] Response:', {
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers['content-type'],
      dataPreview: typeof res.data === 'string' 
        ? res.data.substring(0, 200) 
        : JSON.stringify(res.data).substring(0, 200),
    });

    const contentType = res.headers['content-type'] || '';
    const isHTML = contentType.includes('text/html') || 
                   (typeof res.data === 'string' && res.data.trim().startsWith('<'));

    if (isHTML && (res.status < 200 || res.status >= 300)) {
      const errorMsg = typeof res.data === 'string' 
        ? res.data.substring(0, 500) 
        : 'HTML error response';
      console.error('[Youdel] HTML error response:', {
        status: res.status,
        contentType,
        preview: errorMsg,
      });
      throw new Error(`Youdel returned HTML error (${res.status}): ${errorMsg.substring(0, 100)}`);
    }

    if (res.status < 200 || res.status >= 300) {
      const errorMsg = typeof res.data === 'string' 
        ? res.data.substring(0, 500) 
        : JSON.stringify(res.data);
      throw new Error(`Youdel API error (${res.status}): ${errorMsg.substring(0, 200)}`);
    }

    return { 
      status: res.status, 
      data: res.data,
      isHTML,
    };
  } catch (error) {
    let errorMessage = error.message || 'Unknown error';
    
    if (error.response) {
      const data = error.response.data;
      if (typeof data === 'string' && data.includes('error')) {
        const match = data.match(/error[:\s]+([^<\n]+)/i);
        if (match) {
          errorMessage = `Youdel: ${match[1]}`;
        } else {
          errorMessage = `Youdel HTTP ${error.response.status}: ${data.substring(0, 100)}`;
        }
      } else if (data && typeof data === 'object') {
        errorMessage = data.message || data.error || JSON.stringify(data);
      } else {
        errorMessage = `Youdel HTTP ${error.response.status}: ${error.response.statusText}`;
      }
    }

    const enhancedError = new Error(errorMessage);
    enhancedError.response = error.response;
    enhancedError.status = error.response?.status;
    throw enhancedError;
  }
}

// --- Routes: Configuration -------------------------------------------------

app.get('/api/config', (req, res) => {
  res.json({
    colivry: {
      baseUrl: COLIVRY_API_BASE_URL,
      hasToken: Boolean(COLIVRY_ACCESS_TOKEN),
    },
    goodDelivery: {
      formUrl: GOODDELIVERY_FORM_URL,
      apiBaseUrl: GOODDELIVERY_API_BASE_URL,
      hasApiKey: Boolean(GOODDELIVERY_API_KEY),
      hasSecretKey: Boolean(GOODDELIVERY_SECRET_KEY),
      enabled: Boolean(GOODDELIVERY_FORM_URL),
    },
    youdel: {
      apiBaseUrl: YOUDEL_API_BASE_URL,
      pickupAddUrl: YOUDEL_PICKUP_ADD_URL,
      pickupJsonUrl: YOUDEL_PICKUP_JSON_URL,
      hasApiKey: Boolean(YOUDEL_API_KEY),
      hasApiId: Boolean(YOUDEL_API_ID),
      enabled: Boolean(YOUDEL_API_KEY && YOUDEL_API_ID),
    },
  });
});

// --- Routes: Colivry Data --------------------------------------------------

// 1. Retrieve Exit Vouchers (Bons de sortie)
app.get('/api/exit-vouchers', async (req, res) => {
  try {
    if (!COLIVRY_ACCESS_TOKEN) {
      return res.status(401).json({
        error: 'Colivry access token not configured',
        message: 'Set COLIVRY_ACCESS_TOKEN in .env file',
      });
    }

    const page = req.query.page || 1;
    const limit = req.query.limit || 100;

    console.log('[GET /api/exit-vouchers] Requesting from Colivry...', {
      url: `${COLIVRY_API_BASE_URL}/exit-vouchers`,
      params: { page, limit },
      hasToken: Boolean(COLIVRY_ACCESS_TOKEN),
    });

    const response = await colivryClient.get('/exit-vouchers', {
      params: { page, limit },
    });

    console.log('[GET /api/exit-vouchers] Success:', {
      status: response.status,
      dataCount: response.data?.data?.length || 0,
      total: response.data?.total || 'unknown',
    });

    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const errorMessage = err.response?.data?.message || err.message;
    const errorDetails = err.response?.data || err.message;
    
    console.error('[GET /api/exit-vouchers] Error:', {
      status,
      statusText: err.response?.statusText,
      message: errorMessage,
      details: typeof errorDetails === 'string' 
        ? errorDetails.substring(0, 500) 
        : JSON.stringify(errorDetails).substring(0, 500),
      url: err.config?.url,
      method: err.config?.method,
      hasToken: Boolean(COLIVRY_ACCESS_TOKEN),
    });

    // Provide more helpful error messages
    let userMessage = errorMessage;
    if (status === 401) {
      userMessage = 'Token Colivry invalide ou expiré. Vérifiez COLIVRY_ACCESS_TOKEN dans .env';
    } else if (status === 403) {
      userMessage = 'Accès refusé. Votre token n\'a peut-être pas les permissions pour /exit-vouchers';
    } else if (status === 404) {
      userMessage = 'Endpoint /exit-vouchers non trouvé. Vérifiez l\'URL de l\'API Colivry';
    } else if (!err.response) {
      userMessage = `Erreur réseau: ${err.message}. Vérifiez votre connexion et l'URL ${COLIVRY_API_BASE_URL}`;
    }

    res.status(status).json({
      error: 'Failed to fetch exit vouchers from Colivry',
      status,
      message: userMessage,
      details: errorDetails,
    });
  }
});

// 4. Fetch Colivry orders (for status monitoring)
app.get('/api/colivry/orders', async (req, res) => {
  try {
    if (!COLIVRY_ACCESS_TOKEN) {
      return res.status(401).json({
        error: 'Colivry access token not configured',
        message: 'Set COLIVRY_ACCESS_TOKEN in .env file',
      });
    }

    const response = await colivryClient.get('/orders/all', {
      params: { limit: req.query.limit || 100 },
    });
    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const errorMessage = err.response?.data?.message || err.message;
    const errorDetails = err.response?.data || err.message;
    
    console.error('[GET /api/colivry/orders] Error:', {
      status,
      message: errorMessage,
      details: errorDetails,
    });

    res.status(status).json({
      error: 'Failed to fetch orders from Colivry',
      status,
      message: errorMessage,
      details: errorDetails,
    });
  }
});

// --- Routes: Sync Exit Vouchers → GoodDelivery -----------------------------

app.post('/api/sync/exit-vouchers-to-gooddelivery', async (req, res) => {
  // Create the run summary and record it immediately
  // The returned object is the one in syncRuns array, so we update it directly
  const runSummary = recordRun({
    type: 'exit-vouchers->gooddelivery',
    status: 'running',
    processed: 0,
    success: 0,
    failed: 0,
    details: [],
  });

  try {
    const { page = 1, limit = 50 } = req.body || {};

    console.log('[Sync] Starting sync process...', { page, limit });
    console.log('[Sync] Step 1: Fetching exit vouchers from Colivry...');
    
    if (!COLIVRY_ACCESS_TOKEN) {
      throw new Error('COLIVRY_ACCESS_TOKEN not configured in .env');
    }

    let vouchersRes;
    try {
      vouchersRes = await colivryClient.get('/exit-vouchers', {
        params: { page, limit },
      });
    } catch (colivryError) {
      console.error('[Sync] Failed to fetch exit vouchers from Colivry:', {
        status: colivryError.response?.status,
        message: colivryError.message,
        details: colivryError.response?.data,
      });
      throw new Error(`Cannot fetch exit vouchers from Colivry: ${colivryError.response?.status || 'Network error'} - ${colivryError.message}`);
    }

    const vouchers = vouchersRes.data?.data || [];
    const totalOrders = vouchers.reduce((sum, v) => sum + (Array.isArray(v.orders) ? v.orders.length : 0), 0);
    console.log(`[Sync] Step 1 OK: Found ${vouchers.length} exit vouchers with ${totalOrders} total orders`);
    
    if (vouchers.length === 0) {
      console.warn('[Sync] No exit vouchers found. Nothing to sync.');
      runSummary.status = 'completed';
      return res.json(runSummary);
    }

    console.log(`[Sync] Step 2: Processing orders and sending to ${agency.toUpperCase()}...`);
    
    for (const voucher of vouchers) {
      const orders = Array.isArray(voucher.orders) ? voucher.orders : [];
      console.log(`[Sync] Processing voucher ${voucher.key} with ${orders.length} orders`);
      
      for (const order of orders) {
        runSummary.processed += 1;

        let payload;
        let agencyResponse;
        
        try {
          if (agency === 'gooddelivery') {
            payload = mapToGoodDeliveryForm(order);
            agencyResponse = await postToGoodDelivery(payload);
          } else if (agency === 'youdel') {
            payload = mapToYoudelForm(order);
            agencyResponse = await postToYoudel(payload);
          }

          runSummary.success += 1;
          runSummary.details.push({
            kind: 'order',
            idIntern: payload.code2 || payload.notes || '', // ID Intern (Colivry code)
            colivryKey: order.key,
            voucherKey: voucher.key,
            agencyStatus: agencyResponse.status,
            agency: agency,
          });
          
          if (runSummary.processed % 5 === 0) {
            console.log(`[Sync] Progress: ${runSummary.processed} processed, ${runSummary.success} success, ${runSummary.failed} failed`);
          }
        } catch (e) {
          const errorMsg = e.response?.data || e.message;
          console.error(`[Sync] Failed to post order ${order.key} to ${agency.toUpperCase()}:`, {
            colivryKey: order.key,
            payload: payload,
            error: typeof errorMsg === 'string' ? errorMsg.substring(0, 200) : JSON.stringify(errorMsg).substring(0, 200),
            httpStatus: e.response?.status,
          });
          
          runSummary.failed += 1;
          runSummary.details.push({
            kind: 'order',
            idIntern: payload?.code2 || payload?.notes || order.key,
            colivryKey: order.key,
            voucherKey: voucher.key,
            error: typeof errorMsg === 'string' ? errorMsg.substring(0, 200) : JSON.stringify(errorMsg).substring(0, 200),
            httpStatus: e.response?.status,
            agency: agency,
          });
        }
      }
    }
    
    console.log(`[Sync] Step 2 OK: Completed processing. ${runSummary.success} success, ${runSummary.failed} failed out of ${runSummary.processed} total`);

    runSummary.status = 'completed';
    console.log('[Sync] ✅ Sync completed successfully');
    res.json(runSummary);
  } catch (err) {
    runSummary.status = 'failed';
    runSummary.error = err.response?.data || err.message;
    const status = err.response?.status || 500;
    
    console.error('[POST /api/sync/exit-vouchers-to-gooddelivery] ❌ Sync failed:', {
      status,
      message: err.message,
      stack: err.stack,
      details: err.response?.data,
      processed: runSummary.processed,
      success: runSummary.success,
      failed: runSummary.failed,
    });
    
    // Return both error info and runSummary so frontend can see the failed status
    res.status(status).json({
      ...runSummary,
      error: `Failed to sync exit vouchers to ${agency.toUpperCase()}`,
      message: err.message,
      httpStatus: status,
      details: err.response?.data || err.message,
    });
  }
});

// Legacy endpoint for backward compatibility
app.post('/api/sync/exit-vouchers-to-gooddelivery', async (req, res) => {
  req.body = { ...req.body, agency: 'gooddelivery' };
  // Forward to the new endpoint
  const handler = app._router.stack.find(layer => 
    layer.route && layer.route.path === '/api/sync/exit-vouchers-to-agency' && 
    layer.route.methods.post
  );
  if (handler) {
    return handler.route.stack[0].handle(req, res);
  }
  res.status(404).json({ error: 'Endpoint not found' });
});

// --- Routes: GoodDelivery → Colivry status sync (webhook style) -----------

// Status mapping (same semantic as PHP version, but simplified)
const STATUS_MAPPING = {
  Livré: 'delivered',
  'livre(facture)': 'delivered',
  Remboursé: 'refunded',
  'Prèt pour expédition': 'ready_for_shipment',
  'Reçu par livreur': 'out_for_delivery',
  'En cours': 'in_progress',
  'Mise en distribution': 'out_for_delivery',
  Programmé: 'scheduled',
  Ajouté: 'new',
  'ramasse en agence': 'pickup_at_agency',
  'ramasser en agence': 'pickup_at_agency',
  Retourné: 'returned',
  'Retour client expédié': 'return_shipped',
  'Retour client reçu': 'return_received',
  'Retour livreur expédié': 'return_shipped_by_driver',
  'Retour livreur non reçu': 'return_not_received_by_driver',
  'Retirer du stock': 'removed_from_stock',
  'Demande de retour': 'return_requested',
  'En attente de retour': 'awaiting_return',
  Annulé: 'canceled',
  Annuler: 'canceled',
  Refusé: 'refused',
  Endomagé: 'damaged',
  Perdu: 'lost',
  'Faux destination': 'wrong_address',
  'Hors zone': 'out_of_zone',
  Injoignable: 'unreachable',
  'Pas de réponse': 'no_answer',
  'Pas de réponse 1 jour': 'no_answer',
  'Pas de réponse 2 fois': 'no_answer',
  'Pas de réponse 3 fois': 'no_answer',
  'Pas de réponse après le déplacement': 'no_answer',
  '2 ème jours sans réponse': 'no_answer',
  '3 ème jours sans réponse': 'no_answer',
  Reporté: 'rescheduled',
  'client en voyage': 'recipient_traveling',
  confirmer: 'confirmed',
  'Demande de suivi': 'tracking_requested',
  'En attente': 'pending',
  Change: 'change_requested',
  'Changement adresse': 'address_change',
  'Changement destinataire': 'recipient_change',
  Interessé: 'interested',
  'La poste de maroc': 'post_office_transfer',
};

async function updateColivryOrderStatus(colivryId, status, note, dateReport) {
  // This endpoint is an assumption; adjust when the official PATCH/PUT
  // endpoint for order status is confirmed.
  const endpointCandidates = [
    `/orders/${colivryId}/status`,
    `/orders/${colivryId}`,
  ];

  const body = {
    status,
    state: status,
    note: note || `Synced from GoodDelivery: ${status}`,
    date_report: dateReport || new Date().toISOString(),
  };

  let lastError;
  for (const endpoint of endpointCandidates) {
    try {
      const res = await colivryClient.put(endpoint, body);
      return res.data;
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError || new Error('Failed to update order status in Colivry');
}

// Webhook endpoint that GoodDelivery can call directly
app.post('/webhook/gooddelivery', async (req, res) => {
  const data = req.body || {};

  recordRun({
    type: 'webhook:gooddelivery',
    payload: data,
  });

  if (!data.code || !data.status) {
    return res.status(400).json({
      success: false,
      message: 'Missing required fields: code, status',
    });
  }

  const colivryId = data.code; // Should be CLV-* as per your mapping
  const gdStatus = data.status;
  const mapped = STATUS_MAPPING[gdStatus];

  if (!mapped) {
    return res.status(400).json({
      success: false,
      message: `Unknown GoodDelivery status: ${gdStatus}`,
      knownStatuses: Object.keys(STATUS_MAPPING),
    });
  }

  try {
    const result = await updateColivryOrderStatus(
      colivryId,
      mapped,
      data.note,
      data.date_report
    );

    res.json({
      success: true,
      message: 'Status updated in Colivry',
      colivryId,
      goodDeliveryStatus: gdStatus,
      mappedStatus: mapped,
      colivryResponse: result,
    });
  } catch (err) {
    const status = err.response?.status || 500;
    res.status(status).json({
      success: false,
      message: 'Failed to update status in Colivry',
      status,
      details: err.response?.data || err.message,
    });
  }
});

// --- Monitoring endpoints --------------------------------------------------

// Clean up stale "running" runs (older than 5 minutes)
function cleanupStaleRuns() {
  const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
  syncRuns.forEach(run => {
    if (run.status === 'running' && run.timestamp) {
      const runTime = new Date(run.timestamp).getTime();
      if (runTime < fiveMinutesAgo) {
        run.status = 'failed';
        run.error = run.error || 'Run timeout: no completion after 5 minutes';
        console.warn(`[Cleanup] Marked stale run ${run.id} as failed`);
      }
    }
  });
}

app.get('/api/monitor/runs', (req, res) => {
  cleanupStaleRuns();
  res.json(syncRuns);
});

// --- Start server ----------------------------------------------------------

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Colivry ↔ Agency Sync Server listening on http://localhost:${PORT}`);
  console.log('\n--- Configuration ---');
  console.log(`Colivry API: ${COLIVRY_API_BASE_URL}`);
  console.log(`Colivry Token: ${COLIVRY_ACCESS_TOKEN ? '✓ Configured' : '✗ MISSING (set COLIVRY_ACCESS_TOKEN in .env)'}`);
  console.log(`\nGoodDelivery:`);
  console.log(`  Form URL: ${GOODDELIVERY_FORM_URL}`);
  console.log(`  API Base: ${GOODDELIVERY_API_BASE_URL}`);
  console.log(`  Keys: ${GOODDELIVERY_API_KEY && GOODDELIVERY_SECRET_KEY ? '✓ Configured' : '✗ Optional'}`);
  console.log(`\nYoudel:`);
  console.log(`  API Base: ${YOUDEL_API_BASE_URL}`);
  console.log(`  Pickup Add: ${YOUDEL_PICKUP_ADD_URL}`);
  console.log(`  API Key: ${YOUDEL_API_KEY ? '✓ Configured' : '✗ MISSING (set YOUDEL_API_KEY in .env)'}`);
  console.log(`  API ID: ${YOUDEL_API_ID ? '✓ Configured' : '✗ MISSING (set YOUDEL_API_ID in .env)'}`);
  console.log('---\n');
});


