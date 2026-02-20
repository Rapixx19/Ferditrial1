/**
 * VECTERAI Widget Loader
 *
 * Purpose: Initialize and mount the chat widget on restaurant websites
 *
 * Usage:
 * <script async src="https://YOUR_DOMAIN/widget.js" data-restaurant-id="UUID"></script>
 */
(function() {
  'use strict';

  // Prevent multiple initializations
  if (window.__VECTERAI_WIDGET_LOADED__) {
    console.warn('[VecterAI] Widget already loaded');
    return;
  }
  window.__VECTERAI_WIDGET_LOADED__ = true;

  // Configuration
  var WIDGET_VERSION = '1.0.0';
  var API_BASE_URL = getApiBaseUrl();

  /**
   * Get API base URL from script src
   */
  function getApiBaseUrl() {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].src || '';
      if (src.indexOf('widget.js') !== -1) {
        var url = new URL(src);
        return url.origin;
      }
    }
    return window.location.origin;
  }

  /**
   * Get restaurant ID from script tag
   */
  function getRestaurantId() {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      var restaurantId = scripts[i].getAttribute('data-restaurant-id');
      if (restaurantId) {
        return restaurantId;
      }
    }
    return null;
  }

  /**
   * Initialize widget session
   */
  function initSession(restaurantId, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('POST', API_BASE_URL + '/api/v1/widget/init', true);
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.onreadystatechange = function() {
      if (xhr.readyState === 4) {
        if (xhr.status === 200) {
          try {
            var response = JSON.parse(xhr.responseText);
            callback(null, response);
          } catch (e) {
            callback(new Error('Invalid response'));
          }
        } else {
          var errorMsg = 'Widget init failed';
          try {
            var errResponse = JSON.parse(xhr.responseText);
            errorMsg = errResponse.message || errorMsg;
          } catch (e) {}
          callback(new Error(errorMsg));
        }
      }
    };

    xhr.onerror = function() {
      callback(new Error('Network error'));
    };

    xhr.send(JSON.stringify({ restaurantId: restaurantId }));
  }

  /**
   * Create widget styles
   */
  function createStyles() {
    var style = document.createElement('style');
    style.id = 'vecterai-widget-styles';
    style.textContent = '\
      #vecterai-widget-container { \
        position: fixed; \
        bottom: 20px; \
        right: 20px; \
        z-index: 999999; \
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; \
      } \
      #vecterai-widget-button { \
        width: 60px; \
        height: 60px; \
        border-radius: 50%; \
        background: #3B82F6; \
        border: none; \
        cursor: pointer; \
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15); \
        display: flex; \
        align-items: center; \
        justify-content: center; \
        transition: transform 0.2s, box-shadow 0.2s; \
      } \
      #vecterai-widget-button:hover { \
        transform: scale(1.05); \
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2); \
      } \
      #vecterai-widget-button svg { \
        width: 28px; \
        height: 28px; \
        fill: white; \
      } \
      #vecterai-widget-chat { \
        position: absolute; \
        bottom: 70px; \
        right: 0; \
        width: 380px; \
        height: 520px; \
        background: white; \
        border-radius: 16px; \
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15); \
        display: none; \
        flex-direction: column; \
        overflow: hidden; \
      } \
      #vecterai-widget-chat.open { \
        display: flex; \
      } \
      #vecterai-widget-header { \
        padding: 16px 20px; \
        background: #3B82F6; \
        color: white; \
        display: flex; \
        align-items: center; \
        justify-content: space-between; \
      } \
      #vecterai-widget-header h3 { \
        margin: 0; \
        font-size: 16px; \
        font-weight: 600; \
      } \
      #vecterai-widget-close { \
        background: none; \
        border: none; \
        color: white; \
        cursor: pointer; \
        padding: 4px; \
        opacity: 0.8; \
        transition: opacity 0.2s; \
      } \
      #vecterai-widget-close:hover { \
        opacity: 1; \
      } \
      #vecterai-widget-messages { \
        flex: 1; \
        padding: 16px; \
        overflow-y: auto; \
        background: #F9FAFB; \
      } \
      .vecterai-message { \
        max-width: 80%; \
        padding: 12px 16px; \
        border-radius: 12px; \
        margin-bottom: 12px; \
        font-size: 14px; \
        line-height: 1.5; \
      } \
      .vecterai-message.bot { \
        background: white; \
        color: #1F2937; \
        border: 1px solid #E5E7EB; \
        margin-right: auto; \
      } \
      .vecterai-message.user { \
        background: #3B82F6; \
        color: white; \
        margin-left: auto; \
      } \
      #vecterai-widget-input-area { \
        padding: 16px; \
        border-top: 1px solid #E5E7EB; \
        display: flex; \
        gap: 8px; \
      } \
      #vecterai-widget-input { \
        flex: 1; \
        padding: 12px 16px; \
        border: 1px solid #E5E7EB; \
        border-radius: 24px; \
        font-size: 14px; \
        outline: none; \
        transition: border-color 0.2s; \
      } \
      #vecterai-widget-input:focus { \
        border-color: #3B82F6; \
      } \
      #vecterai-widget-send { \
        width: 40px; \
        height: 40px; \
        border-radius: 50%; \
        background: #3B82F6; \
        border: none; \
        cursor: pointer; \
        display: flex; \
        align-items: center; \
        justify-content: center; \
        transition: background 0.2s; \
      } \
      #vecterai-widget-send:hover { \
        background: #2563EB; \
      } \
      #vecterai-widget-send:disabled { \
        background: #9CA3AF; \
        cursor: not-allowed; \
      } \
      #vecterai-widget-send svg { \
        width: 18px; \
        height: 18px; \
        fill: white; \
      } \
      @media (max-width: 480px) { \
        #vecterai-widget-chat { \
          width: calc(100vw - 32px); \
          height: calc(100vh - 100px); \
          bottom: 70px; \
          right: -4px; \
        } \
      } \
    ';
    document.head.appendChild(style);
  }

  /**
   * Create widget HTML
   */
  function createWidget(config) {
    var container = document.createElement('div');
    container.id = 'vecterai-widget-container';

    var greeting = 'Hi! How can I help you today?';
    if (config && config.settings && config.settings.ui && config.settings.ui.greeting) {
      greeting = config.settings.ui.greeting;
    }

    container.innerHTML = '\
      <div id="vecterai-widget-chat"> \
        <div id="vecterai-widget-header"> \
          <h3>' + (config ? config.restaurantName : 'Chat') + '</h3> \
          <button id="vecterai-widget-close" aria-label="Close chat"> \
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"> \
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/> \
            </svg> \
          </button> \
        </div> \
        <div id="vecterai-widget-messages"> \
          <div class="vecterai-message bot">' + greeting + '</div> \
        </div> \
        <div id="vecterai-widget-input-area"> \
          <input type="text" id="vecterai-widget-input" placeholder="Type a message..." /> \
          <button id="vecterai-widget-send" aria-label="Send message"> \
            <svg viewBox="0 0 24 24"> \
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/> \
            </svg> \
          </button> \
        </div> \
      </div> \
      <button id="vecterai-widget-button" aria-label="Open chat"> \
        <svg viewBox="0 0 24 24"> \
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/> \
        </svg> \
      </button> \
    ';

    document.body.appendChild(container);
    return container;
  }

  /**
   * Add message to chat
   */
  function addMessage(text, isUser) {
    var messagesContainer = document.getElementById('vecterai-widget-messages');
    if (!messagesContainer) return;

    var messageDiv = document.createElement('div');
    messageDiv.className = 'vecterai-message ' + (isUser ? 'user' : 'bot');
    messageDiv.textContent = text;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  /**
   * Initialize widget event listeners
   */
  function initEventListeners(token) {
    var button = document.getElementById('vecterai-widget-button');
    var chat = document.getElementById('vecterai-widget-chat');
    var closeBtn = document.getElementById('vecterai-widget-close');
    var input = document.getElementById('vecterai-widget-input');
    var sendBtn = document.getElementById('vecterai-widget-send');

    // Toggle chat
    button.addEventListener('click', function() {
      chat.classList.add('open');
      button.style.display = 'none';
      input.focus();
    });

    closeBtn.addEventListener('click', function() {
      chat.classList.remove('open');
      button.style.display = 'flex';
    });

    // Send message
    function sendMessage() {
      var text = input.value.trim();
      if (!text) return;

      addMessage(text, true);
      input.value = '';
      sendBtn.disabled = true;

      // TODO: Send to backend chat API with token
      // For now, show a placeholder response
      setTimeout(function() {
        addMessage('Thanks for your message! Our AI assistant will respond shortly.', false);
        sendBtn.disabled = false;
      }, 1000);
    }

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        sendMessage();
      }
    });
  }

  /**
   * Main initialization
   */
  function init() {
    var restaurantId = getRestaurantId();

    if (!restaurantId) {
      console.error('[VecterAI] Missing data-restaurant-id attribute');
      return;
    }

    // Initialize session
    initSession(restaurantId, function(error, response) {
      if (error) {
        console.error('[VecterAI] ' + error.message);
        return;
      }

      // Create and mount widget
      createStyles();
      createWidget(response.config);
      initEventListeners(response.token);

      console.log('[VecterAI] Widget initialized v' + WIDGET_VERSION);
    });
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
