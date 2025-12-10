# Features

- external web chat client for users on alternative websites
- agent queues for conversations
- user and llm operated agents 
- context driven workflows for conversations, this will also assist the llm to drive towards a resolution
 - markdown document referencing the current state with detailed data focus on the provided state
 - if human agent is in charge, conversation should have a recommendations from the llm useing the current identified workflow state
 - if a llm is in charge and the conversation is going negativly or if a human is asked for, it should notify an live agent for them to take over.
- llm and user agents should be able to call tools defined in the current workflow state
- system should authenticate tool calls from llm / agents
- some tool calls should require higher priviledges to call, if alled by agent it should be queued and approved or declined by an account with the appropriate features
- RBAC should be implemented and it should also be customizable
- incoming new conversations should be queued up for a llm or an agent to take on, user will be notified that they are in a queue.
- if the conversation has a signed JWT token that we can authenticate againsts a JWKS endpoint we can allocate the remote user as an authenticated customer role, this should have its own custom rbac options that should allow for different type of tool access and or retrieve customer information.


## Applications


### CServ
- SocketCluster server
- able to register commands from clients and proxy requests





### CData
- SocketCluster client
- registers all CRUD commands on the socketserver
- listens for all datarequests are passed via RPC with socketcluster
- jwt token passed with request
 - authenticates against JWKS endpoint on keycloak
 - contains RBAC keys
- CRUD commands for data
- Postgres and MongoDB backend


### CManage
- Socketcluster client
- Agent Queues
- Conversations
- uses Cllm to evalutate the state of the conversation
- interfaces to LLM via RPC to CLlm
- Workflow Evaluation
 - Monitors conversations and compares to a list of states and key values and will set a current state on a conversation
   - Positive/Negative
   - Selected State
 - workflow state should have recommended states 

### CLlmAgent

- socketcluster client
- registers as an agent to process support queue 
- u


### CLlm

- socketcluster client.
- use an OpenAI Compatible target endpoint to query a llm
- Message Processing Concurrency Limit
- use socketcluster to subscribe to a llmMessage queue
- Receives and returns a session variable
- mcp interface abstraction
- tools calling must been rpc'd over socketcluster
- tool request must be checked against an agent's RBAC


### CWorkflow