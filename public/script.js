const chatContainer = document.getElementById('chatContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const resetBtn = document.getElementById('resetBtn');
const loadingIndicator = document.getElementById('loadingIndicator');

// Initialize session ID from localStorage or generate a new one
let sessionId = localStorage.getItem('booklySessionId');
if (!sessionId) {
    sessionId = generateUuid(); // Simple UUID generator, replace with a robust one if needed
    localStorage.setItem('booklySessionId', sessionId);
}

function generateUuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0,
            v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function addMessage(content, isAgent = false, toolInfo = null) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isAgent ? 'agent-message' : 'user-message'}`;
    
    let contentHTML = `<div class="message-content">${escapeHtml(content)}</div>`;
    
    if (toolInfo && toolInfo.tool_calls && toolInfo.tool_calls.length > 0) {
        contentHTML += `<div class="tool-info">🔧 Used tools: ${toolInfo.tool_calls.join(', ')}</div>`;
    }
    
    messageDiv.innerHTML = contentHTML;
    chatContainer.appendChild(messageDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;
    
    // Add user message to chat
    addMessage(message, false);
    messageInput.value = '';
    
    // Show loading
    loadingIndicator.style.display = 'block';
    sendBtn.disabled = true;
    
    try {
        const response = await fetch('/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Session-ID': sessionId // Send session ID with each request
            },
            body: JSON.stringify({ message: message })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            addMessage(data.response, true, {
                tool_calls: data.tool_calls || []
            });
        } else {
            addMessage(`Error: ${data.error}`, true);
        }
    } catch (error) {
        addMessage(`Error: ${error.message}`, true);
    } finally {
        loadingIndicator.style.display = 'none';
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

async function resetConversation() {
    if (!confirm('Start a new conversation?')) return;
    
    try {
        const response = await fetch('/reset', {
            method: 'POST',
            headers: {
                'X-Session-ID': sessionId
            }
        });
        if (response.ok) {
            chatContainer.innerHTML = `
                <div class="message agent-message">
                    <div class="message-content">
                        Hello! I'm your Bookly support agent. How can I assist you today?
                    </div>
                </div>
            `;
        } else {
            const data = await response.json();
            alert(`Error resetting conversation: ${data.error}`);
        }
    } catch (error) {
        alert(`Error resetting conversation: ${error.message}`);
    } finally {
        messageInput.focus();
    }
}

// Event listeners
sendBtn.addEventListener('click', sendMessage);
resetBtn.addEventListener('click', resetConversation);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

// Focus input on load
messageInput.focus();