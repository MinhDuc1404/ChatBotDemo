(function() {
  var style = document.createElement('style');
  style.textContent = `
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    .chat-container {
      width: 350px;
      height: 500px;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 10px;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
      display: flex;
      flex-direction: column;
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      position: fixed;
      bottom: 20px;
      right: 20px;
      overflow: hidden;
    }
   .chat-header {
     position: relative;
     background: #fff;
     color: #111;
     padding: 20px 15px;
     font-size: 16px;
     font-weight: bold;
     display: flex;
     align-items: center;
     justify-content: space-between;
    }
   .chat-header::after {
     content: "";
     position: absolute;
     left: 0;
     right: 0;
     bottom: -4px;
     height: 4px;
     box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
     pointer-events: none;
    }
    .chat-header-bot {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .chat-header-bot img {
      width: 48px;
      height: 48px;
      border-radius: 50%;
    }
    .chat-header-icons {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .settings-icon, .close-icon {
      cursor: pointer;
      font-size: 16px;
      padding: 8px;
      transition: background 0.3s, transform 0.3s;
      border-radius: 50%;
    }
    .settings-icon:hover, .close-icon:hover {
      background: rgba(0, 0, 0, 0.1);
    }
    .chat-messages {
      flex: 1;
      padding: 20px 10px;
      overflow-y: auto;
      background: #fff;
    }
    .message {
      margin-bottom: 10px;
      display: flex;
      align-items: flex-start;
    }

    .avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #ccc;
      margin-right: 8px;
      flex-shrink: 0;
      object-fit: cover;
    }
    .message .message-content {
      background: #DFE3E8;
      border: 1px solid #DFE3E8;
      border-radius: 10px;
      padding: 8px 12px;
      max-width: 70%;
      position: relative;
    }
    .chat-messages .message.user {
      flex-direction: row-reverse;
    }
    .chat-messages .message.user .avatar {
      margin-left: 8px;
      margin-right: 0;
    }
    .chat-messages .message.user .message-content {
      background: #5c42fc;
      border-color: #5c42fc;
      color: #fff;
    }
    .chat-input {
      padding: 10px 15px;
      border-top: 1px solid #ddd;
      display: flex;
      align-items: center;
      background: #fff;
    }
    .chat-input input {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid #ccc;
      border-radius: 20px;
      outline: none;
      font-size: 14px;
    }
    .chat-input button {
      margin-left: 10px;
      padding: 8px 16px;
      background: #5c42fc;
      border: none;
      border-radius: 20px;
      color: #fff;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.3s;
    }
    .chat-input button:hover {
      background: rgb(65, 44, 197);
    }
    .settings-menu {
      position: absolute;
      top: 45px;
      right: 15px;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      padding: 5px 0;
      opacity: 0;
      transform: translateY(-10px);
      pointer-events: none;
      transition: opacity 0.3s ease, transform 0.3s ease;
      z-index: 100;
    }
    .settings-menu.active {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }
    .settings-menu button {
      background: none;
      border: none;
      padding: 10px 20px;
      width: 100%;
      text-align: left;
      cursor: pointer;
      font-size: 14px;
    }
    .settings-menu button:hover {
      background: #f0f0f0;
    }
    /* Dark mode styles */
    .dark-mode {
      background: #18191a;
      border-color: #3a3b3c;
    }
    .dark-mode .chat-header {
      background: #242526;
      color: #e4e6eb;
    }
    .dark-mode .chat-messages {
      background: #3a3b3c;
    }
    .dark-mode .chat-input {
      background: #242526;
      border-top-color: #3a3b3c;
    }
    .dark-mode .chat-input input {
      background: #3a3b3c;
      border-color: #4e4f50;
      color: #e4e6eb;
    }
    .dark-mode .chat-input button {
      background: #3a3b3c;
    }
    .dark-mode .chat-input button:hover {
      background: #4e4f50;
    }
  `;
  document.head.appendChild(style);

  var container = document.createElement('div');
  container.className = 'chat-container';
  container.innerHTML = `
    <div class="chat-header">
      <div class="chat-header-bot">
        <img src="/assets/images/bot/image.png" alt="Bot Avatar" />
        <span>ChatBot</span>
      </div>
      <div class="chat-header-icons">
        <div class="settings-icon">
          <span>...</span>
        </div>
        <div class="close-icon">&#x2715;</div>
      </div>
    </div>
    <div class="chat-messages">
      <!-- Các tin nhắn sẽ được hiển thị tại đây -->
    </div>
    <div class="chat-input">
      <input type="text" id="ChatInput" placeholder="Nhập tin nhắn...">
      <button id="SendBtn">
        <!-- Icon gửi tin nhắn (paper plane) -->
        <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
        </svg>
      </button>
    </div>
  `;
  document.body.appendChild(container);

  // Tạo settings menu
  var settingsMenu = document.createElement('div');
  settingsMenu.className = 'settings-menu';
  settingsMenu.innerHTML = `
    <button id="darkModeBtn">Chế độ Dark Mode</button>
    <button id="lightModeBtn">Chế độ Light Mode</button>
  `;
  container.appendChild(settingsMenu);

  // Xử lý sự kiện hiển thị settings menu
  var settingsIcon = container.querySelector('.settings-icon');
  settingsIcon.addEventListener('click', function(e) {
    e.stopPropagation();
    settingsMenu.classList.toggle('active');
  });
  document.addEventListener('click', function(e) {
    if (!container.contains(e.target)) {
      settingsMenu.classList.remove('active');
    }
  });

  // Xử lý chuyển đổi Dark Mode
  document.getElementById('darkModeBtn').addEventListener('click', function() {
    container.classList.add('dark-mode');
    settingsMenu.classList.remove('active');
  });
  document.getElementById('lightModeBtn').addEventListener('click', function() {
    container.classList.remove('dark-mode');
    settingsMenu.classList.remove('active');
  });

  // Dữ liệu tin nhắn với thuộc tính avatar (URL ảnh)
  var messages = [
    { sender: 'bot', text: 'Xin chào, bạn có khỏe không?', type: 'bot', avatar: '/assets/images/bot/image.png' },
    { sender: 'bot', text: 'Tôi có thể giúp gì cho bạn không?', type: 'bot', avatar: '/assets/images/bot/image.png' }
  ];

  // Hàm render tin nhắn
  function renderMessages() {
    var messagesDiv = container.querySelector('.chat-messages');
    messagesDiv.innerHTML = ''; 
    messages.forEach(function(msg) {
      var msgDiv = document.createElement('div');
      msgDiv.className = 'message ' + (msg.type === 'user' ? 'user' : '');
      
      var avatar;
      if (msg.avatar) {
        avatar = document.createElement('img');
        avatar.className = 'avatar';
        avatar.src = msg.avatar;
        avatar.alt = msg.sender + ' avatar';
      } else {
        avatar = document.createElement('div');
        avatar.className = 'avatar';
      }
      
      var content = document.createElement('div');
      content.className = 'message-content';
      content.textContent = msg.text;
      
      msgDiv.appendChild(avatar);
      msgDiv.appendChild(content);
      messagesDiv.appendChild(msgDiv);
    });
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }
  renderMessages();

  // Hàm gửi tin nhắn
  function sendMessage() {
    var input = container.querySelector('#ChatInput');
    var text = input.value.trim();
    if (text !== '') {
      messages.push({ sender: 'Bạn', text: text, type: 'user', avatar: 'https://via.placeholder.com/24/008000/FFFFFF' });
      input.value = '';
      renderMessages();
    }
  }
  container.querySelector('#SendBtn').addEventListener('click', sendMessage);
  container.querySelector('#ChatInput').addEventListener('keyup', function(e) {
    if (e.key === 'Enter') {
      sendMessage();
    }
  });

  var closeIcon = container.querySelector('.close-icon');
  closeIcon.addEventListener('click', function() {
    container.style.display = 'none';
  });
})();
