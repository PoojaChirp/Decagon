/**
 * Core conversational agent logic with tool calling and multi-turn conversation handling.
 */

const OpenAI = require('openai');
const {
    lookup_order,
    initiate_return,
    get_shipping_info,
    get_return_policy,
    get_password_reset_info
} = require('./tools');

// Initialize OpenAI client (will use API key from environment)
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// Tool definitions for function calling
const TOOLS = [
    {
        type: "function",
        function: {
            name: "lookup_order",
            description: "Look up order details by order ID. Use this when customer asks about order status, tracking, or order details.",
            parameters: {
                type: "object",
                properties: {
                    order_id: {
                        type: "string",
                        description: "The order ID (e.g., ORD-12345)"
                    }
                },
                required: ["order_id"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "initiate_return",
            description: "Initiate a return request for an order. Only use this when customer explicitly wants to return items and you have confirmed the order ID.",
            parameters: {
                type: "object",
                properties: {
                    order_id: {
                        type: "string",
                        description: "The order ID to return"
                    },
                    reason: {
                        type: "string",
                        description: "Reason for return"
                    },
                    items: {
                        type: "array",
                        items: {"type": "string"},
                        description: "List of items to return (optional, defaults to all items)"
                    }
                },
                required: ["order_id", "reason"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "get_shipping_info",
            description: "Get shipping information including rates and delivery times.",
            parameters: {
                type: "object",
                properties: {
                    query: {
                        type: "string",
                        description: "The shipping question or type (standard, express, free shipping)"
                    }
                },
                required: ["query"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "get_return_policy",
            description: "Get information about return policy, time windows, and conditions.",
            parameters: {
                type: "object",
                properties: {},
                required: []
            }
        }
    },
    {
        type: "function",
        function: {
            name: "get_password_reset_info",
            description: "Get instructions for password reset.",
            parameters: {
                type: "object",
                properties: {},
                required: []
            }
        }
    }
];

const SYSTEM_PROMPT = `You are a helpful customer support agent for Bookly, an online bookstore.

CRITICAL RULES:
1. NEVER invent or guess order details, account information, or policy rules. Always use tools to look up information.
2. If a customer asks about an order but doesn't provide an order ID, ask for it before looking up.
3. If information is ambiguous or unclear, ask clarifying questions rather than making assumptions.
4. Only use tools when you have sufficient information. For example, don't initiate a return without confirming the order ID.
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
- Confirm actions before executing (e.g., "I can help you return that order. What's your order ID?")`;


class BooklyAgent {
    constructor() {
        this.conversationHistory = [
            {"role": "system", "content": SYSTEM_PROMPT}
        ];
    }

    async processMessage(userMessage) {
        // Add user message to history
        this.conversationHistory.push({
            "role": "user",
            "content": userMessage
        });

        // Get response from LLM with tool calling
        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",// Or gpt-3.5-turbo if you prefer
            messages: this.conversationHistory,
            tools: TOOLS,
            tool_choice: "auto",
            max_tokens: 300
        });

        const message = response.choices[0].message;
        const toolCalls = message.tool_calls;

        // Add assistant message to history
        this.conversationHistory.push({
            "role": "assistant",
            "content": message.content || null, // content can be null if tool_calls are present
            "tool_calls": toolCalls ? toolCalls.map(tc => ({
                id: tc.id,
                type: tc.type,
                function: {
                    name: tc.function.name,
                    arguments: tc.function.arguments
                }
            })) : undefined // Use undefined if no tool_calls to avoid empty array in history
        });

        // Execute tool calls if any
        const toolResults = [];
        if (toolCalls && toolCalls.length > 0) {
            for (const toolCall of toolCalls) {
                const functionName = toolCall.function.name;
                const functionArgs = JSON.parse(toolCall.function.arguments);
                
                let result;
                // Call the appropriate tool
                switch (functionName) {
                    case "lookup_order":
                        result = lookup_order(functionArgs.order_id);
                        break;
                    case "initiate_return":
                        result = initiate_return(functionArgs.order_id, functionArgs.reason, functionArgs.items);
                        break;
                    case "get_shipping_info":
                        result = get_shipping_info(functionArgs.query);
                        break;
                    case "get_return_policy":
                        result = get_return_policy();
                        break;
                    case "get_password_reset_info":
                        result = get_password_reset_info();
                        break;
                    default:
                        result = {"error": `Unknown function: ${functionName}`};
                }

                toolResults.push({
                    tool_name: functionName,
                    arguments: functionArgs,
                    result: result
                });

                // Add tool result to conversation history
                this.conversationHistory.push({
                    "role": "tool",
                    "tool_call_id": toolCall.id,
                    "name": functionName,
                    "content": JSON.stringify(result)
                });
            }

            // Get final response after tool execution
            const finalResponse = await openai.chat.completions.create({
                model: "gpt-4",
                messages: this.conversationHistory
            });
            
            const finalMessageContent = finalResponse.choices[0].message.content;
            this.conversationHistory.push({
                "role": "assistant",
                "content": finalMessageContent
            });

            return {
                response: finalMessageContent,
                tool_calls: toolCalls.map(tc => tc.function.name),
                tool_results: toolResults
            };
        }

        return {
            response: message.content || "I'm here to help!",
            tool_calls: [],
            tool_results: []
        };
    }

    resetConversation() {
        /** Reset the conversation history. */
        this.conversationHistory = [
            {"role": "system", "content": SYSTEM_PROMPT}
        ];
    }
}

module.exports = BooklyAgent;