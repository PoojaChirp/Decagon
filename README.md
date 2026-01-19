# Bookly Customer Support Agent (Node.js)

A conversational AI agent prototype for Bookly bookstore customer support, implemented with Node.js and JavaScript.

## Setup

1.  **Clone the repository:**
    ```bash
    git clone <your-repo-link>
    cd Decagon # Or wherever you cloned it
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Set up environment variables:**
    Create a `.env` file in the root directory and add your OpenAI API key and a secret key for session management:
    ```
    OPENAI_API_KEY=your_openai_api_key_here
    PORT=5000
    SECRET_KEY=a-long-random-string-for-session-management
    ```

4.  **Run the application:**
    ```bash
    node server.js
    ```
    You should see `Server running on http://localhost:5000` in your console.

5.  **Open your browser:**
    Navigate to `http://localhost:5000`

## Features Demonstrated

-   ✅ Multi-turn conversations (e.g., collecting order ID before lookup)
-   ✅ Tool usage (order lookup, return initiation, knowledge base queries)
-   ✅ Clarifying questions (asking for order ID when missing)
-   ✅ Hallucination prevention (never invents order details)

## Example Conversations

### Order Status Inquiry
-   User: "What's the status of my order?"
-   Agent: "I'd be happy to help you check your order status. Could you please provide your order ID?"
-   User: "ORD-12345"
-   Agent: [Uses lookup_order tool] "Your order ORD-12345 is shipped..."

### Return Request
-   User: "I want to return my order"
-   Agent: "I can help you with that. What's your order ID?"
-   User: "ORD-12345"
-   Agent: "What's the reason for the return?"
-   User: "Changed my mind"
-   Agent: [Uses initiate_return tool] "I've initiated your return..."

## Architecture

See `DESIGN_DOCUMENT.md` for detailed architecture and design decisions.