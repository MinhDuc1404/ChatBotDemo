
from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import base64
import json
import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from google_auth_oauthlib.flow import Flow
from email.mime.text import MIMEText
import threading
import time
from dotenv import load_dotenv
from langchain.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_groq.chat_models import ChatGroq
from langchain_community.tools.tavily_search import TavilySearchResults
from langchain import PromptTemplate
from langchain.chains import LLMChain
from langchain.agents import initialize_agent, Tool

# Khởi tạo Flask app
app = Flask(__name__)
# Cho phép CORS để có thể gọi API từ các origin khác
CORS(app)

# Load API Key
load_dotenv()
tavily_api_key = os.getenv("TAVILY_API_KEY")
groq_api_key = os.getenv("GROQ_API_KEY")

# Lưu trữ thông tin đăng ký webhook
registered_webhooks = {}

# Khởi tạo LLM từ Groq
llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0.0,
    max_retries=2,
)

# Khởi tạo vectorstore và embeddings
embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")

# Viết prompt template cho xử lý email
email_prompt_template = """
Bạn là một trợ lý email thông minh, được thiết kế để đọc và trả lời email một cách chuyên nghiệp và hữu ích.

**Nội dung email**:
From: {email_from}
Subject: {email_subject}
Body: {email_body}

Hãy tạo một email trả lời chuyên nghiệp và hữu ích cho email này. Đảm bảo phản hồi ngắn gọn, đầy đủ và giải quyết các vấn đề được nêu trong email gốc.

**Phản hồi email**:
"""

email_prompt = PromptTemplate(
    input_variables=["email_from", "email_subject", "email_body"],
    template=email_prompt_template
)
email_chain = LLMChain(llm=llm, prompt=email_prompt)

# Xử lý email với LLM
def process_email_with_llm(email_from, email_subject, email_body):
    try:
        response = email_chain.run(
            email_from=email_from,
            email_subject=email_subject,
            email_body=email_body
        )
        return response.strip()
    except Exception as e:
        print(f"Lỗi khi xử lý email với LLM: {str(e)}")
        return f"Xin lỗi, tôi không thể xử lý email này do lỗi kỹ thuật. {str(e)}"

# Hàm tạo token mới từ refresh token
def get_new_token(refresh_token, client_id, client_secret):
    try:
        token_url = "https://oauth2.googleapis.com/token"
        data = {
            'refresh_token': refresh_token,
            'client_id': client_id,
            'client_secret': client_secret,
            'grant_type': 'refresh_token'
        }
        response = requests.post(token_url, data=data)
        response.raise_for_status()
        return response.json()
    except Exception as e:
        print(f"Lỗi khi lấy token mới: {str(e)}")
        return None

# Khởi tạo dịch vụ Gmail API
def get_gmail_service(refresh_token, client_id, client_secret):
    token_info = get_new_token(refresh_token, client_id, client_secret)
    if not token_info:
        return None
    
    credentials = Credentials(
        token=token_info['access_token'],
        refresh_token=refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=client_id,
        client_secret=client_secret,
        scopes=['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.modify']
    )
    
    return build('gmail', 'v1', credentials=credentials)

# Lấy nội dung email
def get_email_content(service, msg_id):
    try:
        message = service.users().messages().get(userId='me', id=msg_id, format='full').execute()
        
        headers = message['payload']['headers']
        subject = next((header['value'] for header in headers if header['name'].lower() == 'subject'), '(no subject)')
        from_email = next((header['value'] for header in headers if header['name'].lower() == 'from'), '(unknown sender)')
        
        parts = [message['payload']]
        body = ""
        
        while parts:
            part = parts.pop(0)
            if 'parts' in part:
                parts.extend(part['parts'])
            elif 'body' in part and 'data' in part['body'] and part.get('mimeType') == 'text/plain':
                body += base64.urlsafe_b64decode(part['body']['data']).decode('utf-8')
        
        # Nếu không tìm thấy text/plain, thử tìm text/html
        if not body:
            parts = [message['payload']]
            while parts:
                part = parts.pop(0)
                if 'parts' in part:
                    parts.extend(part['parts'])
                elif 'body' in part and 'data' in part['body'] and part.get('mimeType') == 'text/html':
                    body += base64.urlsafe_b64decode(part['body']['data']).decode('utf-8')
                    # Có thể bạn muốn xử lý HTML thành text ở đây
        
        # Nếu vẫn không có body, thử lấy trực tiếp từ payload
        if not body and 'body' in message['payload'] and 'data' in message['payload']['body']:
            body = base64.urlsafe_b64decode(message['payload']['body']['data']).decode('utf-8')
        
        thread_id = message.get('threadId', '')
        
        return {
            'id': msg_id,
            'threadId': thread_id,
            'subject': subject,
            'from': from_email,
            'body': body
        }
    except Exception as e:
        print(f"Lỗi khi lấy nội dung email: {str(e)}")
        return None

# Gửi email trả lời
def send_reply_email(service, email_data, reply_text, replyPrefix, replyFooter):
    try:
        thread_id = email_data['threadId']
        subject = email_data['subject']
        if not subject.lower().startswith('re:'):
            subject = f"{replyPrefix}{subject}"
        
        to_email = email_data['from']
        
        # Định dạng nội dung email
        final_reply = f"{reply_text}\n\n{replyFooter}"
        
        message = MIMEText(final_reply)
        message['to'] = to_email
        message['subject'] = subject
        message['In-Reply-To'] = email_data['id']
        message['References'] = email_data['id']
        
        raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode('utf-8')
        
        service.users().messages().send(
            userId='me',
            body={
                'raw': raw_message,
                'threadId': thread_id
            }
        ).execute()
        
        # Đánh dấu đã đọc
        service.users().messages().modify(
            userId='me',
            id=email_data['id'],
            body={'removeLabelIds': ['UNREAD']}
        ).execute()
        
        return True
    except Exception as e:
        print(f"Lỗi khi gửi email trả lời: {str(e)}")
        return False

# Kiểm tra email
def check_emails(config):
    try:
        gmail_service = get_gmail_service(
            config['refreshToken'], 
            config['clientId'], 
            config['clientSecret']
        )
        
        if not gmail_service:
            return {"error": "Không thể kết nối với Gmail API"}
        
        # Tạo query dựa trên cấu hình
        query = f"label:{config['filterLabel']}"
        if config.get('filterUnread', False):
            query += " is:unread"
        
        # Tìm kiếm email
        results = gmail_service.users().messages().list(
            userId='me',
            q=query,
            maxResults=10
        ).execute()
        
        messages = results.get('messages', [])
        processed_emails = []
        
        for message in messages:
            msg_id = message['id']
            email_data = get_email_content(gmail_service, msg_id)
            
            if email_data:
                # Xử lý email với LLM
                reply_text = process_email_with_llm(
                    email_data['from'],
                    email_data['subject'],
                    email_data['body']
                )
                
                # Gửi phản hồi nếu được cấu hình
                reply_sent = False
                if config.get('autoReply', False):
                    reply_sent = send_reply_email(
                        gmail_service,
                        email_data,
                        reply_text,
                        config.get('replyPrefix', 'Re: '),
                        config.get('replyFooter', 'Trân trọng,\nTrợ lý AI')
                    )
                
                processed_emails.append({
                    'id': msg_id,
                    'subject': email_data['subject'],
                    'from': email_data['from'],
                    'body_summary': email_data['body'][:100] + '...' if len(email_data['body']) > 100 else email_data['body'],
                    'reply': reply_sent,
                    'reply_text': reply_text
                })
        
        return {"emails": processed_emails}
    except Exception as e:
        print(f"Lỗi khi kiểm tra email: {str(e)}")
        return {"error": str(e)}

# API endpoint chính 
@app.route('/', methods=['POST', 'GET'])
def process_question():
    if request.method == 'GET':
        return jsonify({'message': 'API đang hoạt động!'})
    
    data = request.get_json()
    if not data or 'question' not in data:
        return jsonify({'error': 'Vui lòng cung cấp câu hỏi'}), 400
    
    try:
        # Xử lý câu hỏi với mô hình LLM hiện có
        # Thực hiện xử lý giống như trong mã gốc của bạn
        return jsonify({'result': f"Đã xử lý câu hỏi: {data['question']}"})
    except Exception as e:
        return jsonify({'error': f'Đã xảy ra lỗi: {str(e)}'}), 500

# API endpoint để đăng ký webhook Gmail
@app.route('/register', methods=['POST'])
def register_webhook():
    data = request.get_json()
    if not data or not all(key in data for key in ['email', 'refreshToken', 'clientId', 'clientSecret']):
        return jsonify({'error': 'Thiếu thông tin cần thiết'}), 400
    
    try:
        # Kiểm tra xác thực với Gmail
        gmail_service = get_gmail_service(data['refreshToken'], data['clientId'], data['clientSecret'])
        if not gmail_service:
            return jsonify({'error': 'Không thể xác thực với Gmail API'}), 401
        
        # Lưu thông tin webhook
        webhook_id = base64.urlsafe_b64encode(data['email'].encode()).decode()
        registered_webhooks[webhook_id] = {
            'email': data['email'],
            'refreshToken': data['refreshToken'],
            'clientId': data['clientId'],
            'clientSecret': data['clientSecret'],
            'filterLabel': data.get('filterLabel', 'INBOX'),
            'filterUnread': data.get('filterUnread', False),
            'autoReply': data.get('autoReply', False),
            'replyPrefix': data.get('replyPrefix', 'Re: '),
            'replyFooter': data.get('replyFooter', '')
        }
        
        return jsonify({'message': f'Webhook đã được đăng ký thành công cho {data["email"]}', 'webhook_id': webhook_id})
    except Exception as e:
        return jsonify({'error': f'Lỗi khi đăng ký webhook: {str(e)}'}), 500

# API endpoint để kiểm tra email
@app.route('/check-emails', methods=['POST'])
def check_emails_endpoint():
    data = request.get_json()
    if not data or not all(key in data for key in ['email', 'refreshToken', 'clientId', 'clientSecret']):
        return jsonify({'error': 'Thiếu thông tin cần thiết'}), 400
    
    try:
        result = check_emails(data)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': f'Lỗi khi kiểm tra email: {str(e)}'}), 500

# Thư tục chạy background kiểm tra email định kỳ cho các webhook đã đăng ký
def background_email_check():
    while True:
        try:
            for webhook_id, config in registered_webhooks.items():
                print(f"Đang kiểm tra email cho {config['email']}...")
                check_emails(config)
            
            # Kiểm tra mỗi 5 phút
            time.sleep(300)
        except Exception as e:
            print(f"Lỗi trong quá trình kiểm tra email nền: {str(e)}")
            time.sleep(60)  # Nếu có lỗi, đợi 1 phút rồi thử lại

if __name__ == '__main__':
    # Khởi chạy thread kiểm tra email định kỳ
    email_checker_thread = threading.Thread(target=background_email_check, daemon=True)
    email_checker_thread.start()
    
    # Khởi động server
    app.run(debug=True, host='0.0.0.0', port=5000)