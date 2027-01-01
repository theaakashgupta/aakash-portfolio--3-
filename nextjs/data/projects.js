// Project data, ported verbatim from the static site (site/work.html + site/work-*.html).
// `desc` is the case-study meta description; `cardDesc` is the shorter work-index blurb.
// `cardTags`/`chip`/`timeLabel`/`cardPendingLabel` are the work-index presentation;
// `tags`/`summary` are the case-study view. `github`/`demo` are the card action links.
// Inline emphasis uses **bold** and `code`; components/Rich.js renders it as real elements.
// Strings hold plain text only: no raw HTML tags and no HTML entities.

export const projects = [
  {
    "slug": "work-tripmate",
    "grad": "grad-8",
    "label": "AI Agents",
    "title": "TripMate AI: Multi-Agent Travel Planner",
    "summary": "A travel planner that takes one sentence about a trip and works through it as a team of agents: flights, hotels, weather and a day-by-day itinerary, with a stop for human approval before anything is booked.",
    "desc": "A LangGraph multi-agent travel planner on FastAPI with three MCP tool servers, PostgreSQL for trip and booking records, and a human approval step before any booking.",
    "status": "built",
    "tags": [
      "LangGraph",
      "MCP",
      "FastAPI",
      "PostgreSQL"
    ],
    "demo": "https://tripmatetravel.vercel.app/",
    "github": "https://github.com/theaakashgupta/tripmate-ai-with-mcp",
    "also": "tripmate-ai-with-mcp",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "A trip starts as one sentence: where from, where to, how many days, what budget. Everything after that is research, and research is the part nobody wants to do by hand.",
          "TripMate runs it as a graph. A planning agent turns the sentence into structured trip details, then flight, hotel and weather agents each call their own tool server and pass what they found along. An itinerary agent writes the day-by-day plan from those results, and an options agent puts forward one bookable option of each kind.",
          "The chain runs inside LangGraph. FastAPI serves the app, PostgreSQL holds the trip threads and booking records, and the tools are reached over MCP."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**The research is spread out.** Flights, hotels and weather each live on a different site, in a different format.",
          "**Search results are not a plan.** A page of fares and properties still has to be fitted to the days and the budget.",
          "**Booking cannot be undone by asking again.** An agent that can spend money needs a person at the moment it commits.",
          "**A long chain can fail quietly.** Five agents in a row that only answer at the end give no sign of where it stopped."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Planning agent",
            "Reads the request into origin, destination, dates, travellers, budget and currency, the shape every later step works from."
          ],
          [
            "Flight agent",
            "Calls AviationStack through a local MCP server for routes and fares."
          ],
          [
            "Hotel agent",
            "Searches with Tavily over its remote MCP endpoint and keeps the properties that fit the budget."
          ],
          [
            "Weather agent",
            "Calls a small custom MCP server for current conditions and forecast, and falls back to Open-Meteo when no weather key is set."
          ],
          [
            "Itinerary agent",
            "Writes the day-by-day plan around the flights, the hotel and the weather."
          ],
          [
            "Options agent",
            "Prices the bookable options and puts one of each kind forward."
          ],
          [
            "Approval gate",
            "Pauses the graph with a LangGraph interrupt and waits for a person to approve, modify or drop the selection."
          ],
          [
            "Booking",
            "Revalidates the price, books, verifies and writes the receipt, or stops on the payment page when live booking is switched on."
          ]
        ]
      },
      {
        "h": "What it does",
        "bullets": [
          "**One sentence in, a full plan out.** In a test run, a Jaipur request produced fares, three hotels, December weather, a three-day itinerary and a budget breakdown.",
          "**Real tool calls, not recalled prices.** Flight, hotel and weather lookups go through three MCP servers.",
          "**Approval before money.** The graph halts at an interrupt and books only after a person approves; a price that moved on revalidation is sent back for a fresh approval.",
          "**The app never charges anything.** Card details are never typed or stored. In live mode it stops on the provider's payment page and marks the booking AWAITING_PAYMENT.",
          "**Cancelling is gated the same way.** A second interrupt covers cancelling a booking that already exists."
        ]
      },
      {
        "h": "The approval step",
        "p": [
          "The one step that can cost money is the step the graph refuses to automate. Before any booking, prepare_approval gathers everything needed to judge the choice: every option that was compared, the itinerary, the weather and the total. The run stops there on a LangGraph interrupt and waits.",
          "What comes back decides the rest. Approving revalidates the price and books. Asking for something different swaps the selection and loops back to the gate. A price that changed materially forces a new approval. Cancellation runs through its own gate."
        ]
      },
      {
        "h": "Limits worth knowing",
        "note": [
          "The UI is on Vercel, so the page loads immediately; the API is on Render's free tier, which sleeps after 15 minutes without traffic, and a scheduled workflow pings it every 10 minutes to keep it awake. When it is asleep the first request waits about 30 to 40 seconds. The plan itself takes one to two minutes.",
          "Booking runs in a simulated mode by default, so the prices in the booking panel are invented by the simulated provider. Its total on my test was 493.12 INR, which is not a real fare and does not match the itinerary's own 27,000 INR estimate. Live prices need BOOKING_PROVIDER_MODE=playwright, which drives Google Flights and Booking.com in a real browser.",
          "The itinerary, budget and hotel text is written by the model, so treat it as a draft. One run listed the same hotel twice.",
          "AviationStack's quota is monthly, so fare lookups start failing with usage_limit_reached once it is spent."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**LangGraph.** The workflow: a StateGraph of planning, flight, hotel, weather, itinerary and options agents, followed by the approval, booking, cancellation and receipt steps.",
          "**MCP.** Three tool servers: Tavily's remote endpoint, a local AviationStack server, and a custom weather server.",
          "**FastAPI.** The API behind the UI.",
          "**PostgreSQL.** Trip threads, booking records and their status.",
          "**Groq.** The model behind the agents.",
          "**Playwright.** Optional live booking. Reads real fares and rates and walks the checkout as far as the payment page.",
          "**Next.js on Vercel.** The interface, a separate app from the API, which runs on Render."
        ],
        "p_after": [
          "Each run reports its stages — the request understood, flights searched, hotels searched, weather checked, itinerary written, options compared — and the app shows them with the finished plan. The API answers in one response rather than streaming, so while a run is in flight the page shows a live elapsed clock instead of pretending to know which stage it has reached."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "A multi-agent travel planner: LangGraph agents and three MCP tool servers turn one sentence into flights, hotels, weather and a day-by-day itinerary, with a human approval step before any booking.",
    "cardTags": [
      "LangGraph",
      "MCP",
      "FastAPI"
    ],
    "mono": "TM",
    "cardBadge": "built",
    "chip": "▶ Live demo",
    "timeLabel": "Open app",
    "playAria": "Watch demo of TripMate AI"
  },
  {
    "slug": "work-memorymind",
    "grad": "grad-9",
    "label": "Agents + RAG",
    "title": "MemoryMind: Agentic Chatbot with LangGraph",
    "summary": "A chat assistant built as a LangGraph agent: it keeps a separate memory for every conversation, answers from uploaded PDFs, and calls tools for search, maths, weather and stocks, stopping for a human before it buys anything.",
    "desc": "A LangGraph agent in Streamlit with SQLite-checkpointed conversations, FAISS retrieval over uploaded PDFs, tools for search, calculator, weather and stocks, and a human approval interrupt before a simulated stock purchase.",
    "status": "built",
    "tags": [
      "LangGraph",
      "FAISS",
      "Streamlit"
    ],
    "demo": null,
    "github": "https://github.com/theaakashgupta/agentic-chatbot-using-langGraph",
    "also": "MemoryMind chatbot",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "A chat assistant usually forgets everything when the tab closes. MemoryMind keeps a separate thread for each conversation, remembers it across restarts, and can reach outside the model for the things a model should not answer from memory.",
          "It is a LangGraph agent with a set of tools: retrieval over PDFs the user uploads, a web search, a calculator, live weather and stock quotes. One of those tools can spend money in simulation, so that tool stops and asks for approval before it does anything.",
          "The interface is Streamlit, the conversations are checkpointed in SQLite, and the document index is a FAISS vector store."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Chats forget.** A new session starts from zero and there is no way back to an earlier thread.",
          "**A model alone cannot answer everything.** Arithmetic, live prices and the weather need a tool, not a guess.",
          "**Documents need retrieval.** A PDF someone uploads was never in the model's training data.",
          "**An action with consequences needs a pause.** Anything that looks like a purchase should stop for a person."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Chat node",
            "Takes the message, the thread's checkpointed history and the tool definitions, then lets the model decide whether to answer or call a tool."
          ],
          [
            "Tools",
            "Retrieval over the uploaded PDF, web search, calculator, stock quote and weather, each registered as a LangGraph tool with a description the model reads."
          ],
          [
            "Memory",
            "A SQLite checkpointer saves state per thread, so a conversation can be reopened from the sidebar and carries on where it stopped."
          ],
          [
            "Approval interrupt",
            "The simulated purchase tool calls interrupt and hands the question back to the user. The graph does not continue until the person answers."
          ],
          [
            "Streamed answer",
            "The reply streams into the chat and the run is saved to the same thread."
          ]
        ]
      },
      {
        "h": "What's in it",
        "bullets": [
          "**Separate conversations.** Every chat is a thread with its own history, listed in the sidebar and reopenable.",
          "**PDF question answering.** Upload a document and the agent can retrieve from it; the index is built on upload with FAISS.",
          "**Five tools.** Web search, calculator, current weather, stock quote and the PDF retriever.",
          "**Approval before a purchase.** Buying shares is simulated, and the tool stops on a LangGraph interrupt until the user says yes.",
          "**Streamed replies.** Answers arrive as they are generated rather than all at once."
        ]
      },
      {
        "h": "Limits worth knowing",
        "note": [
          "The live deployment is not linked here because it currently fails on the first message: a plain hello returns a raw openai.BadRequestError traceback, which Streamlit shows to the visitor. The repo is what the sections above describe.",
          "Web search needs a Tavily key. Without one the tool is still registered, but it answers that search is unavailable instead of searching.",
          "The purchase tool is a simulation. It records a decision; it never places a real order.",
          "The model is whatever the deployment's environment provides. The code tries a local Ollama model first, then a keyless endpoint, then Grok, Mistral, OpenAI or Gemini depending on which key is set, so behaviour differs between deployments.",
          "Stock quotes come from Alpha Vantage's free tier, which is rate limited."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**LangGraph.** The agent graph, the tool-calling loop and the interrupt.",
          "**Streamlit.** The chat interface, the sidebar threads and the file upload.",
          "**FAISS.** The vector index for uploaded PDFs.",
          "**SQLite.** Thread checkpoints, through LangGraph's SqliteSaver.",
          "**Tavily, Alpha Vantage, OpenWeather.** The live data behind the search, stock and weather tools."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "A LangGraph agent in Streamlit: a memory per conversation, answers from uploaded PDFs, tools for search, maths, weather and stocks, and a human approval step before a simulated stock purchase.",
    "cardTags": [
      "LangGraph",
      "FAISS",
      "Streamlit"
    ],
    "mono": "MM",
    "cardBadge": "built",
    "chip": "Source only",
    "timeLabel": "On GitHub",
    "playAria": "Open the MemoryMind repository"
  },
  {
    "slug": "work-ai-video-assistant",
    "grad": "grad-2",
    "label": "Speech + RAG",
    "title": "AI Video Assistant: Transcript, Summary and Chat from a Video",
    "summary": "Paste a video link and the app turns it into a transcript, a summary with action items and decisions, flashcards and a chat that answers from what was actually said. Whisper for the audio, Gemini for the writing, retrieval for the questions.",
    "desc": "A Next.js and FastAPI app that takes a YouTube link or a local file, transcribes it with Whisper, summarises it with Gemini in a single call, and answers questions about the transcript from a Chroma retrieval chain.",
    "status": "built",
    "tags": [
      "Next.js",
      "FastAPI",
      "Whisper",
      "Gemini",
      "LangChain"
    ],
    "demo": null,
    "github": null,
    "also": "AI Video Assistant",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "A recorded meeting or lecture already contains everything worth knowing. Getting it out means listening again, writing it down, and then deciding what mattered: three passes over the same hour.",
          "This app does those passes in one run. It pulls the audio from a YouTube link or a local file, transcribes it with Whisper, and sends the transcript through a single Gemini call that returns the title, the summary, the action items, the decisions and the open questions together. The transcript stays in memory, so flashcards and a chat are built on the same run.",
          "The frontend is Next.js, the pipeline is Python behind FastAPI, and the interface is built around the four things people do with a recording: read it, skim it, revise it, ask it something."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Recordings are long and the useful part is short.** An hour of talking usually comes down to a few decisions and a list of things to do.",
          "**Notes are written by whoever was paying attention.** Everything said is in the transcript; only some of it reaches the notes.",
          "**Searching a video means scrubbing.** There is no way to ask a recording a question.",
          "**Most transcription tools stop at text.** A wall of transcript is not a summary, and it is not something you can revise from."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Input",
            "A YouTube URL or the path to a file on the machine, plus a language choice of english or hinglish."
          ],
          [
            "Audio",
            "yt-dlp downloads the audio for a YouTube link; a local file is read directly. pydub slices it into pieces the transcriber can take."
          ],
          [
            "Transcription",
            "Whisper transcribes each piece locally, and the hinglish path sends the same pieces to Sarvam's speech-to-text-translate API, which returns English for mixed Hindi and English speech."
          ],
          [
            "Analysis",
            "One Gemini call returns the title, the summary, the action items, the key decisions and the open questions together, so a run costs a single request instead of five."
          ],
          [
            "Session",
            "The transcript is kept in memory and a Chroma index is built from it. Flashcards and chat both answer from that index."
          ]
        ]
      },
      {
        "h": "What it does",
        "bullets": [
          "**Transcript from a link.** A YouTube URL goes straight in; nothing has to be downloaded by hand first.",
          "**Four views of one run.** Transcription, summarisation, flashcards and a chat over the recording.",
          "**Structure, not just text.** The summary comes back with action items, key decisions and open questions separated out.",
          "**Answers from the recording.** The chat retrieves the relevant part of the transcript first and answers from it, rather than from the model's memory.",
          "**One run at a time.** Whisper and the embeddings are heavy on CPU and memory, so the API holds a lock and refuses a second analysis while one is running instead of degrading both."
        ]
      },
      {
        "h": "Limits worth knowing",
        "note": [
          "The demo runs from my own machine and is available on request. It is not a hosted deployment, and the screenshots on this page are from a real run.",
          "YouTube is the fragile part. The audio is fetched through yt-dlp from whatever network the backend runs on, and YouTube blocks datacenter IPs, so the same link that works from a laptop fails from most cloud hosts. That is why the app runs locally instead of being deployed.",
          "Flashcards and chat live in an in-memory session, so restarting the backend clears earlier runs, and the session list is capped at 20.",
          "A run takes a minute or two: the audio downloads, transcribes, then passes through the model. Long recordings take proportionally longer."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**Next.js** — the interface: the input, the language switch and the four result tabs.",
          "**FastAPI** — four endpoints: health, analyze, flashcards and chat.",
          "**Whisper** — local transcription, with Sarvam's speech-to-text-translate API on the hinglish path.",
          "**yt-dlp and pydub** — audio download and slicing.",
          "**Gemini** — the single analysis call behind the title, summary, action items, decisions and questions.",
          "**LangChain and Chroma** — the retrieval chain behind the chat, embedding the transcript with all-MiniLM-L6-v2."
        ]
      }
    ],
    "cardPendingLabel": "Demo on request",
    "cardDesc": "Paste a YouTube link and get a transcript, a summary with action items and decisions, flashcards and a chat that answers from the recording. Whisper for the audio, Gemini for the writing.",
    "cardTags": [
      "Next.js",
      "FastAPI",
      "Whisper"
    ],
    "mono": "AV",
    "cardBadge": "built",
    "chip": "Demo on request",
    "timeLabel": "On request",
    "playAria": "Ask for a run of AI Video Assistant"
  },
  {
    "slug": "work-multi-agent-research",
    "grad": "grad-1",
    "label": "AI Research System",
    "title": "AI-Powered Multi-Agent Research Intelligence",
    "summary": "An agent pipeline that turns a plain-language topic into a researched report — search the live web, read the sources, write it up, then score the result.",
    "desc": "A multi-agent LangGraph system that searches the web with Tavily, extracts pages with BeautifulSoup, writes a structured report and scores it with an AI critic.",
    "status": "built",
    "tags": [
      "Python",
      "LangChain",
      "LangGraph",
      "OpenAI",
      "Tavily",
      "BeautifulSoup",
      "Streamlit"
    ],
    "demo": "https://multi-agent-research-system-aqewssxctmpu5r45pgrxut.streamlit.app/",
    "cover": "/assets/multi-agent-research-cover.jpg",
    "github": "https://github.com/theaakashgupta",
    "also": "Multi-Agent AI System for Automated Web Research and Report Generation",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "The internet almost always contains the answer to a research question. Getting it out still means searching for sources, reading each page, pulling the useful parts together and writing it up — a long chain of manual steps.",
          "This project automates that chain. A team of specialised agents divides the work: one finds sources, one reads them, one writes, and one criticises the output. Each hands its result to the next through shared state, so the pipeline runs end to end from a single line of input."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Research is slow by hand.** Searching, reading, organising and summarising across many sources eats most of the time.",
          "**Models answer from memory.** Without a connection to external sources, a language model can return information that is simply out of date.",
          "**Findings need structure.** Raw excerpts from a dozen pages are not a report — they have to be organised before anyone can use them.",
          "**Output needs checking.** A generated report should be assessed before it is trusted, not assumed correct."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Search Agent",
            "Takes the research topic in natural language and queries the Tavily API to find current, relevant sources."
          ],
          [
            "Reader Agent",
            "Fetches the selected URLs and strips each page down to readable text with BeautifulSoup."
          ],
          [
            "Workflow Manager",
            "Holds the shared state — topic, search results, scraped content — and controls the order every stage runs in."
          ],
          [
            "Writer Chain",
            "Feeds the collected evidence to an LLM and generates a structured research report."
          ],
          [
            "Critic Chain",
            "Reviews the finished report and returns a quality score along with specific improvement suggestions."
          ]
        ]
      },
      {
        "h": "What it does",
        "bullets": [
          "Runs **real-time web search** so results reflect current sources rather than model memory.",
          "**Extracts readable content** from web pages instead of passing raw HTML to the model.",
          "**Generates structured reports** rather than loose summaries.",
          "**Scores its own output** with a dedicated critic stage, so quality is measured and not assumed.",
          "**Keeps state between stages**, so each agent builds on the last instead of starting over."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**Python** — core language for the whole pipeline.",
          "**LangGraph** — state-based workflow that sequences the agents and carries state between them.",
          "**LangChain** — prompt chains and LLM calls for the writer and critic stages.",
          "**OpenAI** — LLM calls for report generation and critique.",
          "**Tavily API** — web search for live source discovery.",
          "**BeautifulSoup** — HTML parsing and readable-text extraction.",
          "**Streamlit** — the web interface the demo runs on."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "An AI research system that researches topics, analyzes web sources and generates structured reports with search, reader, writer and critic agents.",
    "cardTags": [
      "Python",
      "LangChain",
      "LangGraph",
      "OpenAI"
    ],
    "mono": "AI",
    "cardBadge": "built",
    "chip": "▶ Live demo",
    "timeLabel": "Open app",
    "playAria": "Watch demo of Multi-Agent Research Intelligence"
  },
  {
    "slug": "work-pdf-insights",
    "grad": "grad-2",
    "label": "RAG Application",
    "title": "PDF Insights Engine — RAG",
    "summary": "Upload a PDF, ask questions about it, and get answers grounded in the document's own text instead of the model's memory.",
    "desc": "A retrieval-augmented generation app: upload PDFs, index their content into a FAISS vector store and ask questions about the documents.",
    "status": "built",
    "tags": [
      "RAG",
      "LangChain",
      "FAISS",
      "LLMs"
    ],
    "demo": "https://pdf-insight-engine-8wek9gti5pcymzxarczmg8.streamlit.app/",
    "github": "https://github.com/theaakashgupta",
    "also": "Retrieval-Augmented Generation over uploaded documents",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "Asking a language model about a document it has never seen usually gets you a confident guess. Retrieval-augmented generation fixes that by looking the answer up in the document first.",
          "This app takes a PDF, breaks its text into searchable pieces, stores them as vectors, and pulls back only the pieces relevant to each question. The model then answers using that retrieved context, so the response is grounded in what the file actually says."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Long documents are slow to read.** Finding the one relevant paragraph in a long PDF is manual work.",
          "**Keyword search misses meaning.** Searching for “affects revenue” will not match a paragraph that says “drives income”.",
          "**Models cannot be fine-tuned per document.** RAG makes a specific document usable immediately, with no retraining.",
          "**Answers need a source.** Grounding the answer in retrieved text keeps it tied to the document."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Ingest",
            "The uploaded PDF is read and its text extracted for processing."
          ],
          [
            "Chunk",
            "The text is split into smaller passages so each one carries enough context to stand alone."
          ],
          [
            "Embed & index",
            "Each chunk is converted to a vector and stored in a FAISS vector index."
          ],
          [
            "Retrieve",
            "A question is embedded the same way and matched against the index, returning the closest passages."
          ],
          [
            "Generate",
            "The LLM answers using only the retrieved passages as context, so the response stays grounded."
          ]
        ]
      },
      {
        "h": "What it does",
        "bullets": [
          "**Accepts PDF uploads** and processes their content on the fly.",
          "**Answers questions about the document** rather than about general knowledge.",
          "**Semantic retrieval** — matches on meaning, not just matching words.",
          "**Grounded responses** built from retrieved passages instead of model memory."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**LangChain** — retrieval and generation chains that tie the pipeline together.",
          "**FAISS** — vector store for fast similarity search over the document chunks.",
          "**LLMs** — embeddings and the final grounded answer.",
          "**Streamlit** — the upload-and-ask interface used by the live demo."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "A Retrieval-Augmented Generation app — upload PDFs, process their content and ask questions about the documents.",
    "cardTags": [
      "RAG",
      "LangChain",
      "FAISS",
      "LLMs"
    ],
    "mono": "PDF",
    "cardBadge": "built",
    "chip": "▶ Live demo",
    "timeLabel": "Open app",
    "playAria": "Watch demo of PDF Insights Engine"
  },
  {
    "slug": "work-movie-recommendation",
    "grad": "grad-3",
    "label": "Machine Learning",
    "title": "Movie Recommendation System",
    "summary": "Content-based recommendations that compare a film's metadata against the rest of the catalogue using TF-IDF vectors and cosine similarity.",
    "desc": "A content-based movie recommendation system using TF-IDF and cosine similarity, served through a FastAPI backend.",
    "status": "built",
    "tags": [
      "Scikit-learn",
      "TF-IDF",
      "FastAPI"
    ],
    "demo": "https://codewithskyies-movie-recommendation-system-streamlit-app-nxrndo.streamlit.app/",
    "video": "/assets/movie-recommendation-demo.mp4",
    "screenshot": "/assets/movie-recommendation-screenshot.jpg",
    "cover": "/assets/movie-recommendation-cover.jpg",
    "github": "https://github.com/theaakashgupta",
    "also": "Content-based filtering with cosine similarity",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "Recommendation systems are usually split into two families: collaborative filtering, which leans on what other people watched, and content-based filtering, which leans on what a film is actually made of.",
          "This one is content-based. Each movie is described by its metadata — plot, genre, cast, themes — and that text is turned into a TF-IDF vector. Similarity between those vectors is what drives every recommendation.",
          "The upside is that it works on day one. There is no cold-start problem, because it never needs other users' behaviour to make its first suggestion."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Describe",
            "Collect the text metadata for each movie — plot, genre, cast and keywords."
          ],
          [
            "Vectorise",
            "Build a TF-IDF matrix over that text, down-weighting common words so distinctive terms carry more signal."
          ],
          [
            "Compare",
            "Take the cosine similarity between a target film and every other film in the catalogue."
          ],
          [
            "Rank",
            "Return the highest-scoring matches, each with its similarity score attached."
          ]
        ]
      },
      {
        "h": "Results",
        "p": [
          "Similarity scores from the running app show the model clustering films by content rather than by popularity alone:"
        ],
        "scores": [
          [
            "Interstellar",
            "0.94"
          ],
          [
            "Arrival",
            "0.87"
          ],
          [
            "Blade Runner 2049",
            "0.80"
          ]
        ],
        "after_scores": [
          "High-scoring pairs share subject matter and tone — hard science-fiction first contact and exploration — which is exactly what content-based filtering should surface."
        ]
      },
      {
        "h": "What it does",
        "bullets": [
          "**Recommends from content**, so it works before any user history exists.",
          "**Ranks by cosine similarity**, giving a transparent score for every suggestion.",
          "**Explains itself** — the score makes it obvious why two films were paired.",
          "**FastAPI backend** serving the model, with a Streamlit interface on top."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**Scikit-learn** — TF-IDF vectorisation and the similarity computation.",
          "**TF-IDF** — turns unstructured movie text into comparable numeric vectors.",
          "**Cosine similarity** — measures how close two films are regardless of text length.",
          "**FastAPI** — serves the model over an HTTP API.",
          "**Streamlit** — the app interface used by the live demo."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "Content-based recommendations using TF-IDF and cosine similarity — Interstellar 0.94 · Arrival 0.87 · Blade Runner 2049 0.80.",
    "cardTags": [
      "Scikit-learn",
      "TF-IDF",
      "FastAPI"
    ],
    "mono": "MOV",
    "cardBadge": "built",
    "chip": "▶ Demo video",
    "timeLabel": "Watch video",
    "playAria": "Watch demo of Movie Recommendation System"
  },
  {
    "slug": "work-mental-health",
    "grad": "grad-4",
    "label": "Machine Learning",
    "title": "Mental Health Score Predictor",
    "summary": "A scikit-learn regression model that scores a student's mental health from social media usage, sleep and stress — served behind a validated FastAPI endpoint.",
    "desc": "A scikit-learn mental health score regression model served through FastAPI, taking social media usage, sleep, study hours and stress as inputs.",
    "status": "built",
    "tags": [
      "Scikit-learn",
      "FastAPI",
      "Pandas",
      "Pydantic"
    ],
    "demo": "https://mental-health-score-1-jswj.onrender.com/",
    "cover": "/assets/mental-health-cover.jpg",
    "github": "https://github.com/theaakashgupta/mental-health-score",
    "also": "Regression over the Student Social Media and Mental Health dataset",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "Social media use and student wellbeing are usually discussed in qualitative terms. This project turns the relationship into a number: given a student's daily habits, the model returns a mental health score.",
          "It is a regression problem, not a classification one — the target is a continuous score rather than a yes/no label. The trained model is serialised with joblib and served behind a FastAPI endpoint with strict input validation."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "Validate",
            "Incoming data is checked by a Pydantic model — numeric ranges are enforced and categorical fields are restricted to known values."
          ],
          [
            "Assemble",
            "The twelve validated fields are assembled into a single-row Pandas DataFrame with the exact column names the model was trained on."
          ],
          [
            "Group country",
            "Countries outside the top-ten seen in training are folded into a single “Other” group so unseen values cannot skew the prediction."
          ],
          [
            "Predict",
            "The serialised scikit-learn pipeline runs on the row and returns a score, rounded to two decimal places."
          ]
        ]
      },
      {
        "h": "Inputs",
        "bullets": [
          "**Demographics** — age, gender, country and academic level.",
          "**Platform use** — most-used platform, purpose of use, average daily usage hours and daily unlocks.",
          "**Routine** — study hours, physical activity hours and sleep hours per night.",
          "**Stress** — self-reported stress level."
        ],
        "p_after": [
          "Twelve features in total, each range-checked at the API boundary — age between 10 and 100, usage and sleep between 0 and 24 hours — so a malformed request is rejected before it can reach the model."
        ]
      },
      {
        "h": "The API",
        "bullets": [
          "**POST /predict** — accepts a validated student profile and returns the score.",
          "**Typed request and response models** — Pydantic models document the contract and enforce it at runtime.",
          "**Categorical enums** — gender, academic level, platform, purpose and stress level are restricted to the values the model knows.",
          "**JSON responses** — plain JSON, so the model is usable from any client or language."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**Scikit-learn** — the regression model and training pipeline.",
          "**Joblib** — serialises the trained model to disk for loading at startup.",
          "**Pandas** — builds the feature row the model expects.",
          "**FastAPI + Pydantic** — validated request handling and the HTTP API.",
          "**Render** — the deployment the live demo runs on."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "A regression model that scores a student's mental health from social media usage, sleep, study hours and stress — served behind a FastAPI endpoint.",
    "cardTags": [
      "Scikit-learn",
      "FastAPI",
      "Pandas"
    ],
    "mono": "MH",
    "cardBadge": "built",
    "chip": "▶ Live demo",
    "timeLabel": "Open app",
    "playAria": "Watch demo of Mental Health Score Predictor"
  },
  {
    "slug": "work-code-review",
    "grad": "grad-5",
    "label": "AI Agent",
    "title": "Code Review Agent",
    "summary": "A LangGraph agent that reads a code snippet and returns a structured review — an analysis, a list of concrete issues, and a written report.",
    "desc": "A LangGraph multi-node code review agent: analyzer, issue finder and report generator backed by Mistral, served through FastAPI with a Next.js frontend.",
    "status": "progress",
    "tags": [
      "LangGraph",
      "FastAPI",
      "Mistral",
      "Next.js"
    ],
    "demo": null,
    "github": null,
    "also": "Three-node LangGraph workflow with a typed shared state",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "A code review agent that takes a snippet and returns the three things a review actually needs: an understanding of what the code does, a list of specific problems, and a written recommendation.",
          "The work is split across three LangGraph nodes rather than one long prompt. Each node has a single job and passes a typed state to the next, which keeps every step inspectable and easy to change on its own."
        ]
      },
      {
        "h": "How it works",
        "flow": [
          [
            "analyzer",
            "Reads the code and produces a brief analysis of its purpose, structure and concerns."
          ],
          [
            "issue_finder",
            "Works from that analysis to list three to five specific issues, each on its own line."
          ],
          [
            "report_generator",
            "Combines the analysis and the issue list into a formatted report with Summary, Issues and Recommendation sections."
          ]
        ],
        "p_after": [
          "The graph is compiled once at startup and invoked per request, so the compiled workflow is reused across calls rather than rebuilt each time."
        ]
      },
      {
        "h": "The state",
        "bullets": [
          "A single **CodeReviewState** TypedDict carries **code**, **initial_analysis**, **issues** and **final_report** between nodes.",
          "Nodes return partial dictionaries, so each one only declares the fields it changes.",
          "The graph is **linear** — analyzer → issue_finder → report_generator → end — which keeps behaviour predictable."
        ]
      },
      {
        "h": "Models, API and frontend",
        "bullets": [
          "**Mistral** — `mistral-small-latest` via LangChain, run at temperature 0 for consistent, repeatable reviews.",
          "**FastAPI** — a single `POST /review` endpoint that seeds the state, invokes the graph and returns analysis, issues and report together.",
          "**Next.js 16 + React 19 + Tailwind 4** — the frontend that sends code and renders the review.",
          "**CORS locked to localhost:3000** — the API only accepts requests from the dev frontend origin."
        ]
      },
      {
        "h": "Status",
        "p": [
          "This build is still in progress. The agent, API and frontend are working locally, and the repository and a hosted demo are still to come."
        ]
      }
    ],
    "cardPendingLabel": "Repo & demo link coming soon",
    "cardDesc": "An AI agent that reviews pull requests automatically — reading diffs, flagging bugs and style issues, leaving structured comments.",
    "cardTags": [
      "LLM",
      "Automation"
    ],
    "mono": "CR",
    "cardBadge": "progress",
    "chip": "Coming soon",
    "timeLabel": "In progress",
    "playAria": ""
  },
  {
    "slug": "work-heart-disease",
    "grad": "grad-6",
    "label": "Machine Learning",
    "title": "Heart Disease Prediction",
    "summary": "A classification model that predicts heart disease risk from patient health metrics — built to support earlier screening.",
    "desc": "A heart disease risk classification model covering data cleaning, feature selection and model evaluation on medical datasets.",
    "status": "progress",
    "tags": [
      "Classification",
      "Healthcare",
      "Scikit-learn"
    ],
    "demo": null,
    "github": null,
    "also": "Binary classification on medical data",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "Cardiovascular risk is often identified late, because the signals that precede it sit scattered across routine health measurements. A classification model gives those measurements a single readable output: predicted risk, yes or no.",
          "This project builds that model end to end, treating the data work as the main problem rather than an afterthought — on medical datasets, what you clean and which features you keep decides the result."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Scattered signals** — risk factors are spread across several measurements that nobody reviews together.",
          "**Late detection** — by the time symptoms are clear, the opportunity for early intervention has passed.",
          "**Noisy medical data** — missing values, duplicates and inconsistent records have to be handled before training."
        ]
      },
      {
        "h": "Approach",
        "flow": [
          [
            "Clean",
            "Handle missing values, remove duplicates and normalise inconsistent records in the dataset."
          ],
          [
            "Select features",
            "Keep the measurements that actually carry signal and drop the ones that add noise or leak the target."
          ],
          [
            "Train",
            "Fit a classification model on the prepared features."
          ],
          [
            "Evaluate",
            "Measure performance on held-out data rather than on the data the model was trained on."
          ]
        ]
      },
      {
        "h": "Status",
        "p": [
          "This build is still in progress. The repository is not public yet, so there is nothing to link to — it will be added here when it is ready."
        ]
      }
    ],
    "cardPendingLabel": "Repo link coming soon",
    "cardDesc": "A classification model predicting heart disease risk — data cleaning, feature selection and evaluation on medical datasets.",
    "cardTags": [
      "Classification",
      "Healthcare"
    ],
    "mono": "MED",
    "cardBadge": "progress",
    "chip": "Coming soon",
    "timeLabel": "In progress",
    "playAria": ""
  },
  {
    "slug": "work-vyaparsathi",
    "grad": "grad-7",
    "label": "Full Stack",
    "title": "VyaparSathi — Business OS",
    "summary": "A shop app for Indian retailers: billing typed or spoken in Hindi and Hinglish, inventory with low-stock alerts, customer credit, sales and analytics, plus an assistant that answers questions from the shop's own numbers.",
    "desc": "A React and FastAPI app for small shops — billing with voice input, inventory, customer credit, sales, analytics and an assistant that answers from the shop's own data, on PostgreSQL.",
    "status": "built",
    "tags": [
      "React",
      "FastAPI",
      "PostgreSQL",
      "Vite"
    ],
    "demo": "https://smart-business-system-nu.vercel.app/",
    "github": null,
    "also": "VyaparSaathi",
    "sections": [
      {
        "h": "Overview",
        "p": [
          "VyaparSathi is built for the counter of a small Indian shop, where billing, stock and customer credit are still done by hand or spread across three different apps.",
          "It puts them in one place: a bill takes stock down, an unpaid bill becomes that customer's credit, and the dashboard reads the day's sales, low stock and recent invoices from the same data.",
          "React with Vite on the front end, FastAPI on the back end, PostgreSQL for the data, deployed on Vercel and Render."
        ]
      },
      {
        "h": "The problem",
        "bullets": [
          "**Billing by hand** — a written bill means a wrong total and no record to check it against.",
          "**Stock found out too late** — a product runs out while a customer is standing at the counter.",
          "**Credit in a notebook** — nobody can say at a glance who owes what.",
          "**No single view** — sales, stock and outstanding credit live in different places, so the day's picture has to be worked out by hand."
        ]
      },
      {
        "h": "What's in the app",
        "bullets": [
          "**Billing** — search by product name, SKU or variant, set a discount, apply tax, take Cash, UPI, Card or Pay Later, hold a bill, then generate the invoice.",
          "**Speak to Bill** — build the same bill from a spoken line in Hindi, Hinglish or English; the sentence is parsed into items and quantities before the bill is made.",
          "**Inventory** — products and variants, stock adjustments and low-stock alerts; a sale reduces stock.",
          "**Customers and credit** — a record per customer with the credit balance and the payments against it.",
          "**Sales** — the invoice list, recording a payment against a bill, and sharing an invoice over WhatsApp.",
          "**Dashboard and analytics** — today's sales, orders, product count, low-stock count and estimated profit, a 7-day sales chart, top products, category performance and inventory value.",
          "**Assistant** — plain-language questions about the shop, like which products are not selling well, answered from that shop's own sales and stock.",
          "**Demo and sign-in** — a demo store to try the app without signing up; email or Google sign-in for a real business."
        ]
      },
      {
        "h": "How the assistant answers",
        "p": [
          "The assistant does not guess. A question is answered from the same tables the dashboard reads — sales, stock and customers — through the app's own analytics routes."
        ],
        "bullets": [
          "**Built from the shop's records** — top sellers, low stock, category revenue, month-on-month change and declining products are all computed from that shop's data.",
          "**Advice, not marketplace data** — restock suggestions and insights come from what the shop has actually sold; the app does not present them as market prices, buyer demand or verified leads."
        ]
      },
      {
        "h": "Limits worth knowing",
        "note": [
          "The front end is on Vercel's free plan and the API on Render's free tier, which sleeps when idle, so the first request after a quiet spell can take up to a minute to wake.",
          "Voice billing depends on the speech-to-text service behind the app. When that service is unavailable, typed product search still builds the same bill."
        ]
      },
      {
        "h": "Tech stack",
        "bullets": [
          "**React 18 + Vite** — the single-page front end, built and hosted on Vercel.",
          "**FastAPI** — the REST API: auth, businesses, products, sales, customers, analytics, assistant and voice routes.",
          "**PostgreSQL on Supabase** — businesses, products and variants, customers, sales and payments.",
          "**Email and Google sign-in** — with each business's data kept separate from every other business."
        ],
        "p_after": [
          "Recording a sale cascades: stock comes down, an unpaid amount shows up against the customer's credit, an invoice number is generated, and the dashboard figures update from the same rows."
        ]
      }
    ],
    "cardPendingLabel": null,
    "cardDesc": "Billing, inventory, customer credit, sales and analytics for small shops, plus an assistant that answers from the shop's own data.",
    "cardTags": [
      "React",
      "FastAPI",
      "PostgreSQL"
    ],
    "mono": "VS",
    "cardBadge": "built",
    "chip": "▶ Live demo",
    "timeLabel": "Open app",
    "playAria": "Watch demo of VyaparSathi"
  }
];

export const STATUS_TEXT = { built: 'Built', progress: 'In progress' };

export function adjacentProjects(slug) {
  const i = projects.findIndex((p) => p.slug === slug);
  return { prev: i > 0 ? projects[i - 1] : null, next: i < projects.length - 1 ? projects[i + 1] : null };
}
