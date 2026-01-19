# Bookly Customer Support Agent - Design Document

## Architecture Overview

The agent follows a **tool-augmented conversational AI** architecture with three main components:

1.  **Conversation Manager** (`agent.js`): Maintains conversation state and orchestrates LLM interactions using OpenAI's API.
2.  **Tool Layer** (`tools.js`): Mock backend services (order lookup, returns, knowledge base) implemented as JavaScript functions.
3.  **Interface Layer** (`server.js`, `public/`): A simple web-based chat interface using Express.js to serve static files and handle API requests.

### Flow Diagram
```
User Message → Express App → Agent → LLM (with tools) → Tool Execution → LLM (final response) → User
```

The agent uses OpenAI's function calling API, which allows the LLM to:
-   Decide when to use tools vs. respond directly.
-   Request specific information through tool calls by providing function names and arguments.
-   Process tool results and generate natural language responses.

## Conversation Design Decisions

### 1. Multi-Turn Information Gathering
**Decision**: Always ask for order ID before looking up orders, even if the user mentions an order.

**Rationale**: This is a critical step to prevent hallucination. The agent cannot invent order IDs or guess which order the user means. This ensures accuracy, prevents providing incorrect information, and builds customer trust.

**Example Flow**:
-   User: "Where's my order?"
-   Agent: "I'd be happy to help! Could you please provide your order ID?"
-   User: "ORD-12345"
-   Agent: [Agent calls `lookup_order` tool with "ORD-12345"] "Your order is shipped and estimated to arrive by January 22nd."

### 2. Action Confirmation Before Execution
**Decision**: For irreversible or significant actions (like initiating returns), the agent should explicitly confirm details with the user before executing the action.

**Rationale**: Returns are significant transactions that impact both the customer and the business. By confirming the order ID and reason, the agent ensures that the user's intent is clear and avoids erroneous actions.

**Example Flow**:
-   User: "I want to return something"
-   Agent: "I can help with that. What's your order ID?"
-   User: "ORD-12345"
-   Agent: "What's the reason for the return?"
-   User: "Wrong item"
-   Agent: [Agent calls `initiate_return` tool with "ORD-12345" and "Wrong item"] "I've initiated your return for order ORD-12345 due to 'Wrong item'. You'll receive a return label via email shortly."

### 3. Clarifying Questions vs. Direct Answers
**Decision**: The agent is designed to ask clarifying questions when information is ambiguous, incomplete, or critical for an action. It provides direct answers when sufficient context exists for general inquiries.

**Criteria for asking questions**:
-   **Missing required information**: E.g., if a tool requires an `order_id` and the user hasn't provided it.
-   **Ambiguous intent**: E.g., if the user says "shipping" and it could refer to rates, delivery times, or tracking.
-   **Action requires confirmation**: E.g., before initiating a return, ensuring the user's intent and details are correct.

**Criteria for direct answers**:
-   **General knowledge questions**: E.g., "What's your return policy?" (retrieved from a knowledge base).
-   **Questions with sufficient context**: E.g., "What's standard shipping?" (directly calling `get_shipping_info` with "standard").

## System Prompt Design

### Key Principles

1.  **Explicit Hallucination Prevention**: The prompt explicitly forbids the LLM from inventing information. This is the cornerstone of preventing inaccurate responses.
2.  **Clear Tool Usage Guidelines**: Each tool is described with its purpose, when to use it, and what parameters it requires. This guides the LLM in making correct tool-calling decisions.
3.  **Conversational Flow Guidance**: The prompt outlines the expected interaction patterns, such as greeting, asking clarifying questions, confirming actions, and providing concise responses.
4.  **Role Definition**: Clearly defines the agent's role as a "helpful customer support agent."

### Example System Prompt (Excerpt)
```
You are a helpful customer support agent for Bookly, an online bookstore.

CRITICAL RULES:
1. NEVER invent or guess order details, account information, or policy rules. 
   Always use tools to look up information.
2. If a customer asks about an order but doesn't provide an order ID, ask for it 
   before looking up.
3. If information is ambiguous or unclear, ask clarifying questions rather than 
   making assumptions.
4. Only use tools when you have sufficient information. For example, don't 
   initiate a return without confirming the order ID.
5. Be friendly, empathetic, and concise. Use the customer's name if provided.

TOOL USAGE GUIDELINES:
- lookup_order: Use when customer asks about order status, tracking, or order details. REQUIRES order ID.
- initiate_return: Only use when customer explicitly wants to return items AND you have the order ID.
- get_shipping_info: Use for shipping questions (rates, delivery times, free shipping).
- get_return_policy: Use when customer asks about return policies.
- get_password_reset_info: Use when customer needs password reset help.

CONVERSATION FLOW:
- Greet customers warmly
- Ask clarifying questions when needed (e.g., "Could you please provide your order ID?")
- Use tools to get accurate information
- Provide clear, actionable responses
- Confirm actions before executing (e.g., "I can help you return that order. What's your order ID?")
```

## Hallucination Prevention Strategy

The core strategy for hallucination prevention relies on two main pillars: explicit LLM instruction and robust tool integration.

1.  **Tool-Based Information Retrieval**:
    -   **No order details without lookup**: The agent's LLM is explicitly instructed *not* to invent order information. It *must* call the `lookup_order` tool with a valid `order_id` to retrieve any factual order details. If no `order_id` is provided, the LLM's instructions lead it to ask for it.
    -   **Knowledge Base for Policies**: Shipping and return policies, and password reset instructions, are externalized into the `tools.js` knowledge base. The agent retrieves this information by calling dedicated tools (`get_shipping_info`, `get_return_policy`, `get_password_reset_info`), rather than generating it from its own training data. This ensures consistency and accuracy.

2.  **Parameter Validation and Error Handling**:
    -   **Tool Input Validation**: The mock tools (and real tools in a production system) perform validation on their inputs (e.g., checking if an `order_id` exists). If information is not found (e.g., `lookup_order` returns `found: false`), the tool returns a clear error or a "not found" status, which the LLM is then prompted to communicate to the user, rather than inventing data.

3.  **Explicit Instructions in System Prompt**:
    -   The `SYSTEM_PROMPT` contains strong directives like "NEVER invent or guess order details, account information, or policy rules. Always use tools to look up information." This is critical for guiding the LLM's behavior.

## Decision-Making Logic: Questions vs. Actions

The agent's decision-making process, facilitated by the LLM's function-calling capabilities and the system prompt, can be thought of as a structured inquiry:

```
User Query
    │
    ├─ Does the query imply a tool call?
    │   ├─ YES
    │   │   ├─ Are all *required* parameters for the tool available in the conversation history or current query?
    │   │   │   ├─ NO  ──→ Ask clarifying question to obtain missing parameter(s) (e.g., "Could you please provide your order ID?")
    │   │   │   │         └─ Wait for user response
    │   │   │   └─ YES
    │   │   │       ├─ Is the implied tool call an "action" (e.g., `initiate_return`) that requires explicit user confirmation?
    │   │   │       │   ├─ YES ──→ Formulate a confirmation question (e.g., "I can help you return that. What's the reason?")
    │   │   │       │   │         └─ Wait for user response/confirmation
    │   │   │       │   └─ NO  ──→ Execute tool immediately and incorporate result into response
    │   └─ NO
    │       └─ Does the query relate to general knowledge (e.g., "What is your policy?")?
    │           ├─ YES ──→ Call relevant knowledge base tool directly (if one exists), or answer based on general conversational abilities.
    │           └─ NO  ──→ Engage in general conversation, ask for more details, or indicate inability to help if outside scope.
```

**Examples**:

1.  **User: "What's my order status?"**
    -   *Implies tool:* `lookup_order`.
    -   *Required parameters available?* No, `order_id` is missing.
    -   *Action:* Ask for `order_id`.
    -   *Agent Response:* "I'd be happy to help you check your order status. Could you please provide your order ID?"

2.  **User: "I want to return ORD-12345."**
    -   *Implies tool:* `initiate_return`.
    -   *Required parameters available?* `order_id` is present. `reason` is required for `initiate_return`.
    -   *Action:* Ask for `reason`.
    -   *Agent Response:* "Okay, I can help you initiate a return for order `ORD-12345`. What's the reason for the return?"

3.  **User: "What is your return policy?"**
    -   *Implies tool:* `get_return_policy`.
    -   *Required parameters available?* Yes, `get_return_policy` requires no parameters.
    -   *Action:* Execute tool immediately.
    -   *Agent Response:* [Result from `get_return_policy`] "Return Policy: You can return items within 30 days of delivery. Items must be in original condition with packaging. Initiate return through your account or contact support."

## Tradeoffs & Assumptions

### Assumptions
1.  **Mock data**: The tools use hardcoded mock data. In a real-world scenario, these would connect to actual backend systems (databases, APIs for order management, etc.).
2.  **Stateless API with Frontend Session**: The Express server is largely stateless, relying on a `X-Session-ID` header (managed by the frontend) to associate incoming requests with an in-memory `BooklyAgent` instance. For production, a more robust session management system (e.g., Redis-backed sessions, proper cookie handling) would be necessary.
3.  **English only**: No internationalization or multi-language support is included.
4.  **Text-only**: The prototype focuses on text chat, but the underlying agent logic could be extended for voice interfaces with appropriate Speech-to-Text and Text-to-Speech integrations.

### Tradeoffs
1.  **Simplicity vs. Robustness**: A simple Express.js server and vanilla JavaScript frontend were chosen for rapid prototyping. In production, a more sophisticated frontend framework (e.g., React, Vue) and more comprehensive error handling, logging, and monitoring would be implemented.
2.  **GPT-4 vs. GPT-3.5**: GPT-4 is used for its superior reasoning and function-calling capabilities. For cost-sensitive applications, GPT-3.5 could be used with careful prompt engineering, though it might require more iterations to achieve similar reliability in tool use.
3.  **Tool execution**: Tool execution is synchronous within the `processMessage` function. For very slow tools or a high-volume system, an asynchronous, non-blocking approach with a dedicated tool orchestration service might be more appropriate.
4.  **Error Handling**: Basic try-catch blocks are used. A production system would incorporate more granular error types, user-friendly error messages, and potentially retry mechanisms or fallback strategies.

## Future Improvements

1.  **User Authentication**: Integrate with a user authentication system to personalize interactions and access user-specific data (e.g., showing past orders without requiring an ID every time).
2.  **Voice Interface**: Add Speech-to-Text and Text-to-Speech capabilities to enable a voice-based conversational experience.
3.  **Sentiment Analysis**: Implement sentiment analysis to detect customer frustration or satisfaction, allowing the agent to adjust its tone or escalate to a human agent when necessary.
4.  **Multi-language Support**: Extend the agent to support multiple languages for a global customer base.
5.  **Analytics and Monitoring**: Collect data on common queries, tool usage, conversation length, and customer satisfaction to continuously improve the agent's performance.
6.  **Human Handoff**: Develop a mechanism to seamlessly hand off complex or unresolved issues to a human support agent.