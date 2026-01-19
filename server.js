/**
 * Express web application for Bookly customer support chat interface.
 */

require('dotenv').config();
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const BooklyAgent = require('./agent');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.SECRET_KEY || 'dev-secret-key-change-in-production';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple session management (in-memory for demo purposes)
const sessions = {}; // Stores { sessionId: agentInstance }

app.use((req, res, next) => {
    let sessionId = req.headers['x-session-id'] || req.cookies?.sessionId;
    if (!sessionId || !sessions[sessionId]) {
        sessionId = uuidv4();
        sessions[sessionId] = new BooklyAgent();
        // For actual production, use proper cookie-based session management
        // res.cookie('sessionId', sessionId, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
    }
    req.sessionId = sessionId;
    req.agent = sessions[sessionId];
    next();
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/chat', async (req, res) => {
    const userMessage = req.body.message ? req.body.message.trim() : '';

    if (!userMessage) {
        return res.status(400).json({'error': 'Message is required'});
    }

    try {
        const result = await req.agent.processMessage(userMessage);
        
        // Include session ID in response headers for frontend to persist if needed
        res.setHeader('X-Session-ID', req.sessionId); 
        res.json({
            'response': result.response,
            'tool_calls': result.tool_calls || [],
            'tool_results': result.tool_results || []
        });
    } catch (error) {
        console.error("Error processing message:", error);
        res.status(500).json({'error': `Error processing message: ${error.message}`});
    }
});

app.post('/reset', (req, res) => {
    try {
        req.agent.resetConversation();
        res.json({'success': true});
    } catch (error) {
        console.error("Error resetting conversation:", error);
        res.status(500).json({'error': `Error resetting conversation: ${error.message}`});
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});