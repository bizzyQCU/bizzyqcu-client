import apiClient from '../../lib/api-client';

// ============================================================================
// SUBSYSTEM 3: ORDER, PAYMENT, CART & DELIVERY MANAGEMENT
// Mirrors bizzyqcu-server: src/modules/orders & src/modules/cart
// ============================================================================

/**
 * GET /orders/my-orders
 * @param {object} [params]
 * @returns {Promise<{success: boolean, count: number, data: object[], pagination?: object}>}
 */
export const getMyOrders = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/orders/my-orders', { params: cleanParams });
  return response.data;
};

/**
 * GET /orders/pickup-locations
 * Returns approved pickup stores and official QCU campus delivery buildings.
 */
export const getPickupLocations = async () => {
  const response = await apiClient.get('/orders/pickup-locations');
  return response.data;
};

/**
 * POST /orders
 * Creates order(s) atomically per store on the server and returns created orders.
 */
export const createOrder = async (orderData) => {
  const response = await apiClient.post('/orders', orderData);
  return response.data;
};

/**
 * POST /orders/:id/verify-payment
 * Actively verifies PayMongo Checkout Session status with PayMongo API and confirms payment + receipt.
 */
export const verifyOrderPayment = async (orderIdentifier) => {
  const response = await apiClient.post(`/orders/${encodeURIComponent(orderIdentifier)}/verify-payment`);
  return response.data;
};

/**
 * PATCH /orders/:id/status
 */
export const updateOrderStatus = async (orderId, status, reason) => {
  const payload = { status };
  if (reason && String(reason).trim()) {
    payload.reason = String(reason).trim();
  }
  const response = await apiClient.patch(`/orders/${orderId}/status`, payload);
  return response.data;
};

/** Cancels an order with a required reason (server restores stock). */
export const cancelOrder = (orderId, reason) =>
  updateOrderStatus(orderId, 'CANCELLED', reason);

/**
 * GET /orders/:id
 */
export const getOrderById = async (orderId) => {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response.data;
};

/**
 * GET /orders/:id/messages
 */
export const getOrderMessages = async (orderId) => {
  const response = await apiClient.get(`/orders/${orderId}/messages`);
  return response.data;
};

/**
 * POST /orders/:id/messages
 */
export const sendOrderMessage = async (orderId, message) => {
  const response = await apiClient.post(`/orders/${orderId}/messages`, { message });
  return response.data;
};

export const getConversations = async () => (await apiClient.get('/conversations')).data;
export const openConversation = async (storeId) => (await apiClient.post('/conversations', { storeId })).data;
export const getConversationMessages = async (conversationId) => (await apiClient.get(`/conversations/${conversationId}/messages`)).data;
export const sendConversationMessage = async (conversationId, message, orderId) =>
  (await apiClient.post(`/conversations/${conversationId}/messages`, { message, ...(orderId ? { orderId } : {}) })).data;

// ============================================================================
// REFUNDS & NOTIFICATIONS
// ============================================================================

export const requestOrderRefund = async (orderId, payload) => {
  const response = await apiClient.post(`/orders/${orderId}/refunds`, payload);
  return response.data;
};

export const getMyRefunds = async (params = {}) => {
  const response = await apiClient.get('/refunds/my', { params });
  return response.data;
};

export const getNotifications = async (params = {}) => {
  const response = await apiClient.get('/notifications', { params });
  return response.data;
};

export const markNotificationRead = async (notificationId) => {
  const response = await apiClient.patch(`/notifications/${notificationId}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await apiClient.patch('/notifications/read-all');
  return response.data;
};

// ============================================================================
// PRODUCT REVIEWS (/api/v1/reviews)
// ============================================================================

export const submitProductReview = async (payload) => {
  const response = await apiClient.post('/reviews', payload);
  return response.data;
};

export const getProductReviews = async (productId, params = {}) => {
  const response = await apiClient.get(`/reviews/product/${encodeURIComponent(productId)}`, { params });
  return response.data;
};

export const getStoreReviews = async (storeId, params = {}) => {
  const response = await apiClient.get(`/reviews/store/${encodeURIComponent(storeId)}`, { params });
  return response.data;
};

// ============================================================================
// SERVER-BACKED CART (/api/v1/cart)
// ============================================================================

export const getServerCart = async () => {
  const response = await apiClient.get('/cart');
  return response.data;
};

export const addServerCartItem = async (productId, quantity = 1) => {
  const response = await apiClient.post('/cart/items', { productId, quantity });
  return response.data;
};

export const updateServerCartItem = async (cartItemId, quantity) => {
  const response = await apiClient.patch(`/cart/items/${cartItemId}`, { quantity });
  return response.data;
};

export const removeServerCartItem = async (cartItemId) => {
  const response = await apiClient.delete(`/cart/items/${cartItemId}`);
  return response.data;
};

export const clearServerCart = async () => {
  const response = await apiClient.delete('/cart');
  return response.data;
};

/**
 * POST /orders (single atomic checkout or per-group fallback)
 * When all groups share checkout details, sends ONE atomic POST /orders call with
 * combined items so bizzyqcu-server creates per-store orders in a single transaction.
 */
export const createMultiStoreOrders = async (orderGroups, options = {}) => {
  const results = {
    orders: [],
    gcashCheckoutUrls: [],
    errors: {},
  };

  if (!Array.isArray(orderGroups) || orderGroups.length === 0) {
    return results;
  }

  const first = orderGroups[0];
  const canCombineAtomically = orderGroups.every(
    (g) =>
      g.deliveryMethod === first.deliveryMethod &&
      g.paymentMethod === first.paymentMethod &&
      g.campusBuilding === first.campusBuilding &&
      g.campusRoomNumber === first.campusRoomNumber &&
      g.pickupInstructions === first.pickupInstructions &&
      g.deliveryNotes === first.deliveryNotes &&
      g.buyerContactNumber === first.buyerContactNumber
  );

  const allCartItemIds = Array.from(
    new Set(orderGroups.flatMap((g) => g.cartItemIds || []).filter(Boolean))
  );

  const sharedIdempotencyKey = options.idempotencyKey || first.idempotencyKey;

  const payloads = canCombineAtomically
    ? [
        {
          deliveryMethod: first.deliveryMethod,
          paymentMethod: first.paymentMethod,
          ...(first.campusBuilding ? { campusBuilding: first.campusBuilding } : {}),
          ...(first.campusRoomNumber ? { campusRoomNumber: first.campusRoomNumber } : {}),
          ...(first.pickupInstructions ? { pickupInstructions: first.pickupInstructions } : {}),
          ...(first.deliveryNotes ? { deliveryNotes: first.deliveryNotes } : {}),
          ...(first.buyerContactNumber ? { buyerContactNumber: first.buyerContactNumber } : {}),
          ...(sharedIdempotencyKey ? { idempotencyKey: sharedIdempotencyKey } : {}),
          ...(allCartItemIds.length > 0 ? { cartItemIds: allCartItemIds } : {}),
          items: orderGroups.flatMap((g) => g.items || []),
        },
      ]
    : orderGroups.map((g, idx) => ({
        ...g,
        ...(sharedIdempotencyKey ? { idempotencyKey: `${sharedIdempotencyKey}-${idx}` } : {}),
      }));

  for (const orderData of payloads) {
    try {
      const headers = orderData.idempotencyKey
        ? { 'Idempotency-Key': orderData.idempotencyKey }
        : undefined;
      const response = await apiClient.post('/orders', orderData, headers ? { headers } : undefined);
      const payload = response.data?.data ?? response.data;
      const createdOrders = Array.isArray(payload?.orders)
        ? payload.orders
        : Array.isArray(payload)
          ? payload
          : payload && (payload.id || payload.orderNumber)
            ? [payload]
            : [];

      results.orders.push(...createdOrders);
      createdOrders.forEach((order) => {
        const checkoutUrl = order?.checkoutUrl || order?.payment?.checkoutUrl || payload?.checkoutUrl;
        if (checkoutUrl) {
          results.gcashCheckoutUrls.push({
            storeId: order?.storeId || orderData.storeId,
            checkoutUrl,
            orderNumber: order?.orderNumber || order?.id,
          });
        }
      });
    } catch (error) {
      const errKey = orderData.storeId || 'checkout';
      const fieldMessage = Object.values(error.fieldErrors || {})[0];
      results.errors[errKey] = {
        message: fieldMessage || error.apiMessage || error.response?.data?.message || error.message,
      };
    }
  }

  return results;
};
