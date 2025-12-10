

app/cserv
- socket cluster server
- clients can register and tag functions
- clients can query by tag to detiremine available functionality


app/cllm
- socket cluster client
- BullMQ to queue messaging and processing
- Functions to register on the server
    - All OpenAI Endpoint functionality
    - a prometheus /metrics query

app/cwebchat
- socket cluster client
- nextjs
- socket.io
- mongodb for data storage
- web chat client that calls on cllm via cserv
- response should stream data and show tokens per second
- can manage multiple conversations
- should show message queue count
- live graph of the metrics data from cllm
- can see the list of available mcp servers and can chose to have it included with the message sent


app/c-mcp-github
- socket cluster client
- interfaces with github issues
- provides a mcp endpoint over cserv

app/c-mcp-router
- socket cluster client
- can register existing mcp clients and servers
- advertise each mcp server individually via cserv