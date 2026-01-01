#!/usr/bin/env python
# coding: utf-8

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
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
if not tavily_api_key:
    print("Chưa có TAVILY_API_KEY. Hãy thiết lập biến môi trường này!")
else:
    print("TAVILY_API_KEY đã được nạp.")

# Khởi tạo vectorstore và embeddings
documents = [
    "Hà Nội là thủ đô của Việt Nam với nhiều di tích lịch sử quan trọng.",
    "Việt Nam có nền ẩm thực phong phú, nổi bật với phở, bánh mì và các món ăn độc đáo.",
    "Thời tiết ở Hà Nội thường có mùa đông lạnh và mùa hè nóng, đi kèm với mưa phùn vào mùa thu.",
    "Thời tiết bây giờ ở Hà Nội có nhiệt độ là 30 độ C",
    "Người đang hỏi bạn có tên là Đức"
]

embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
vectorstore = FAISS.from_texts(documents, embeddings)

# Khởi tạo LLM free từ Groq
llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0.0,
    max_retries=2,
)

# Khởi tạo Tool Search
search_tool = TavilySearchResults()

# Viết prompt template
prompt_template = """
Bạn là một trợ lý AI thông minh, được thiết kế để trả lời các câu hỏi của người dùng một cách chính xác và hữu ích. 
Bạn chỉ được phép sử dụng thông tin được truy xuất từ dữ liệu trong các tài liệu đã cho và không được phép tìm kiếm thông tin từ nguồn bên ngoài.

**Câu hỏi của người dùng**: {question}

**Thông tin truy xuất từ RAG** (nếu có): {context}

**Lịch sử trò chuyện** (nếu có): {chat_history}

Hãy trả lời câu hỏi dựa trên thông tin từ {context} nếu phù hợp. Đảm bảo câu trả lời ngắn gọn, rõ ràng và đúng trọng tâm.

**Trả lời**:
"""

prompt = PromptTemplate(input_variables=["question", "context", "chat_history"], template=prompt_template)
chain = LLMChain(llm=llm, prompt=prompt)

# Xây dựng tool Retrieval
def retrieve_context(question: str) -> str:
    context_docs = vectorstore.as_retriever().invoke(question)
    return ". ".join([doc.page_content for doc in context_docs]) if context_docs else "Không có thông tin bổ sung."

def rag_tool(question: str) -> str:
    context = retrieve_context(question)
    if context == "Không có thông tin bổ sung":  
        return "Không có thông tin phù hợp trong RAG, cần sử dụng Search."
    return chain.run(question=question, context=context, chat_history="")

def search_content_tool(question: str) -> str:
    return search_tool.invoke(
        {
            "query": f"{question}",
            "include_answer": True
        }
    )[0]["content"]

# Khởi tạo tools
tools = [
    Tool(
        name="RAG",
        func=rag_tool,
        description="Truy xuất thông tin nội bộ từ vector store và trả lời câu hỏi dựa trên context."
    ),
    Tool(
        name="Search",
        func=search_content_tool,
        description="Tìm kiếm thông tin trên web qua Tavily."
    )
]

# Tùy chỉnh prompt
prefix = """Answer the following questions as best you can. You have access to the following tools:

- RAG: Truy xuất thông tin nội bộ từ vector store và trả lời câu hỏi dựa trên context.
- Search: Tìm kiếm thông tin trên web qua Tavily.

Use the following format:

Thought: [your thought in Vietnamese]
Action: [tool name]
Action Input: [input to the tool in Vietnamese]

Observation: [the result from the tool]
Thought: [your thought in Vietnamese]


Thought: Tôi sẽ trả lời câu hỏi.
Final Answer: [your final answer in Vietnamese]

**Hướng dẫn quan trọng**:
- Khi có đủ thông tin từ công cụ RAG, hãy đưa ra câu trả lời cuối cùng.
- Nếu RAG đưa ra thông tin là "Không có thông tin phù hợp trong RAG, cần sử dụng Search." , **lập tức chuyển sang công cụ Search.
- Khi đưa ra Thought: không được xuất hiện thêm Thought ở đầu.
"""

suffix = "Begin!\nQuestion: {input}\nAgent Scratchpad: {agent_scratchpad}\n"

# Khởi tạo agent với prompt tùy chỉnh
agent = initialize_agent(
    tools=tools,
    llm=llm,
    agent="zero-shot-react-description",
    verbose=False,  # Tắt verbose mode khi chạy API
    handle_parsing_errors=True,
    agent_kwargs={
        "prefix": prefix,
        "suffix": suffix,
        "input_variables": ["input", "agent_scratchpad"]
    }
)


def process_question(question: str) -> str:
    return agent.invoke(question)["output"]

@app.route('/api/ask', methods=['POST'])
def ask_question():
    data = request.get_json()
    
    if not data or 'question' not in data:
        return jsonify({'error': 'Vui lòng cung cấp câu hỏi'}), 400
    
    question = data['question']
    
    try:
        answer = process_question(question)
        return jsonify({'answer': answer})
    except Exception as e:
        return jsonify({'error': f'Đã xảy ra lỗi: {str(e)}'}), 500
    

@app.route('/', methods=['GET'])
def home():
    return jsonify({'message': 'API ChatBot đang hoạt động!'})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)