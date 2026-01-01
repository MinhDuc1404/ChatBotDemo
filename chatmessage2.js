(function () {
    var chatConfig = {
        chatWidth: '350px',
        chatHeight: '500px',
        borderRadius: '10px',
        color: {
          background: '#fff',
          headerBackground: '#fff',
          headerText: '#0d0d0c',
          messagesBackground: '#fff',
          userMessageBackground: '#DCF8C6',
          userMessageBorder: '#b2e5b9',
          otherMessageBackground: '#fff',
          otherMessageBorder: '#ccc'
        }
      };
    var style = `<style>
    .chat-container {
      width: ${chatConfig.chatWidth};
      height: ${chatConfig.chatHeight};
      background: ${chatConfig.color.background};
      display: flex;
      flex-direction: column;
      border: 1px solid #ddd;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
      font-family: "Calibre-Medium", Helvetica, Arial, sans-serif;
      position: fixed;
      bottom: 20px;
      right: 20px;
      overflow: hidden;
    }
    .chat-header {
     background: ${chatConfig.color.headerBackground};
     color: ${chatConfig.color.headerText};
     padding: 10px 15px;
     font-size: 16px;
     font-weight: bold;
     display: flex;
     border-radius: 16px 16px 0 0;
     align-items: center;
     justify-content: space-between;
     border-bottom: 1px solid;  
    }
    </style>

    `
    var container = document.createElement('div');
    container.className = 'chat-container';
    container.innerHTML = `
    <div class="chat-header">
        <span>Chat</span>
        <span style="cursor:pointer;">&#x2715;</span>
    </div>
    <div class="chat-messages">
        <div class="message bot">
             <div class="avatar">

             </div>
             <div class="content">
                test
             </div>
        </div>
        <div class="message user"
             <div class="avatar">
             </div>
             <div class="content">
               test
             </div>
        </div>
    </div>
    <div class="chat-input">
        <input type="text" id="ChatInput" placeholder="Nhập tin nhắn... ">
        <button id="SendBtn">Gửi</button>
    </div>
    `;
    document.body.appendChild(container);
})