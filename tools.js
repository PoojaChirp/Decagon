/**
 * Mock tools for the Bookly customer support agent.
 * These simulate real backend systems.
 */

// Mock order database
const MOCK_ORDERS = {
    "ORD-12345": {
        "order_id": "ORD-12345",
        "customer_email": "customer@example.com",
        "status": "shipped",
        "items": ["The Great Gatsby", "1984"],
        "shipping_address": "123 Main St, City, State 12345",
        "order_date": "2024-01-15",
        "tracking_number": "TRACK-789",
        "estimated_delivery": "2024-01-22"
    },
    "ORD-67890": {
        "order_id": "ORD-67890",
        "customer_email": "customer@example.com",
        "status": "processing",
        "items": ["To Kill a Mockingbird"],
        "shipping_address": "123 Main St, City, State 12345",
        "order_date": "2024-01-20",
        "tracking_number": null,
        "estimated_delivery": "2024-01-27"
    }
};

// Mock knowledge base
const KNOWLEDGE_BASE = {
    "shipping": {
        "standard": "Standard shipping takes 5-7 business days and costs $4.99",
        "express": "Express shipping takes 2-3 business days and costs $9.99",
        "free_threshold": "Free shipping on orders over $35"
    },
    "returns": {
        "window": "You can return items within 30 days of delivery",
        "condition": "Items must be in original condition with packaging",
        "process": "Initiate return through your account or contact support"
    },
    "password_reset": {
        "process": "Go to bookly.com/reset-password and enter your email"
    }
};

function lookup_order(order_id) {
    /** Look up order details by order ID. */
    order_id = order_id.toUpperCase().trim();
    if (MOCK_ORDERS[order_id]) {
        return {"found": true, "order": MOCK_ORDERS[order_id]};
    }
    return {"found": false, "order_id": order_id};
}

function initiate_return(order_id, reason, items = null) {
    /** Initiate a return request for an order. */
    const order = lookup_order(order_id);
    if (!order.found) {
        return {"success": false, "error": "Order not found"};
    }
    
    return {
        "success": true,
        "return_id": `RET-${order_id}`,
        "order_id": order_id,
        "status": "pending",
        "reason": reason,
        "items": items || order.order.items,
        "message": "Return request created. You'll receive a return label via email."
    };
}

function get_shipping_info(query) {
    /** Get shipping information from knowledge base. */
    const queryLower = query.toLowerCase();
    if (queryLower.includes("standard")) {
        return KNOWLEDGE_BASE.shipping.standard;
    } else if (queryLower.includes("express")) {
        return KNOWLEDGE_BASE.shipping.express;
    } else if (queryLower.includes("free")) {
        return KNOWLEDGE_BASE.shipping.free_threshold;
    } else {
        return `${KNOWLEDGE_BASE.shipping.standard}. ${KNOWLEDGE_BASE.shipping.express}. ${KNOWLEDGE_BASE.shipping.free_threshold}.`;
    }
}

function get_return_policy() {
    /** Get return policy information. */
    const policy = KNOWLEDGE_BASE.returns;
    return `Return Policy: ${policy.window}. ${policy.condition}. ${policy.process}.`;
}

function get_password_reset_info() {
    /** Get password reset instructions. */
    return KNOWLEDGE_BASE.password_reset.process;
}

module.exports = {
    lookup_order,
    initiate_return,
    get_shipping_info,
    get_return_policy,
    get_password_reset_info
};