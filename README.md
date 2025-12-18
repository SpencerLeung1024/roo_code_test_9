# Roo Code Test 9: 2D, 3D, and 4D Pong

![Title Image and Summary of Results](IMAGES/wai6sam6mo1jiu3jin4gau3sei3wai4jing4.jpg)

It's the end of 2025. Can AI models make 4D Pong?

The highly anticipated sequel to [Roo Code Test 5](https://github.com/SpencerLeung1024/roo_code_test_5).

## Models Tested

- openai/gpt-5.2
- google/gemini-3-pro-preview
- anthropic/claude-opus-4.5
- moonshotai/kimi-k2-thinking
- z-ai/glm-4.6
- minimax/minimax-m2

## Methodology

As in Roo Code Test 5, this is awful science (n=1).

I start each model in a top-level Orchestrator task. I check in once in a while to see if the model is blocked on `npm run dev` or a question. If it ran a server I report what I see. I call it quits if there is no visible improvement or visible degradation after 3 reports.

## Results

The only two projects I consider "playable" are from GPT-5.2 and Opus 4.5. I give GPT-5.2 first place, although neither of them implemented all features and were completely correct.

I was surprised by how difficult this task was for the models. There's probably thousands of examples of 2D Pong online, using all sorts of frameworks. I thought the "hard" part would be correctly handling movement axes and bouncing in 3D and 4D. I added using a phone's sensors as an input device as a stretch goal but the two models with "playable" projects were able to get it working.

Out of all 6 projects, GPT-5.2's project was the closest to correct functionality. There are no rounds; the game runs and scores (inverted so that the ball going through P1's side is a point for P1) increment forever until reset. the UI is nothing spectacular but it works.

Opus 4.5 used the most tokens and cost the most money. It really gave its all in designing the interface and visuals. Unfortunately the Claudes have historically been stronger in frontend "pop" than in backend correctness and this is true here. There's some issues with control in 4D and phone control stops working after the first round.

In distant third place is Gemini 3 Pro. The game is not playable in 3D and 4D. Only one of the input axes on keyboard and mouse work. Phone control does not work at all. Gemini 3 Pro is allegedly the best model at frontend right now but it made a plain interface. I guess it read the Roo Code Test 9 requirements and decided plain was sufficient.

Each model chose a different projection for representing 4D. GPT-5.2 used one 3D view (one of the four dimensions is lost), which is then projected to your 2D screen (losing two dimensions in total). Opus 4.5 used two 3D views and color for the ball's W position. Gemini used the stereotypical tesseract projection of a cube inside a cube. None of them are really interpretable by humans. I recommend putting a bunch of bots and watching them make moves beyond human comprehension.

None of the three open source models that can use Roo Code were able to make playable 2D Pong, let alone 3D and 4D.

More details are in `results.txt`.

To run the projects:
```
cd {folder_name}
npm install
npm start
```
Then go to [http://localhost:3000](http://localhost:3000/).

GPT-5.2 uses port 5173.

K2 Thinking uses `cd kimi/server`.

## Cool Table

|Model|Folder|Ranking|Cost|Tokens|Requests|
|---|---|---|---|---|---|
|openai/gpt-5.2|gpt|🥇|$2.17|2.41M|65|
|google/gemini-3-pro-preview|gemini|🥉|$3.82|4.44M|211|
|anthropic/claude-opus-4.5|claude|🥈|$24.5|13.9M|214|
|moonshotai/kimi-k2-thinking|kimi|❌|$1.28|???|???|
|z-ai/glm-4.6|glm|❌|$2.42|7.89M|153|
|minimax/minimax-m2|minimax|❌|$1.12|4.31M|110|

My K2 Thinking provider in Roo Code was configured as a direct API to Moonshot AI. https://platform.moonshot.ai/console does not show token usage or requests. Oops.

## Gallery

<details>
<summary>Click to Open (6 Images)</summary>

![GPT-5.2](IMAGES/gpt.jpg)
🥇 *GPT-5.2 - First Place*

![Claude Opus 4.5](IMAGES/claude.jpg)
🥈 *Claude Opus 4.5 - Second Place*

![Gemini 3 Pro](IMAGES/gemini.jpg)
🥉 *Gemini 3 Pro - Third Place*

![Kimi K2](IMAGES/kimi.jpg)
*Kimi K2*

![GLM 4.6](IMAGES/glm.jpg)
*GLM 4.6*

![Minimax M2](IMAGES/minimax.jpg)
*MiniMax M2*

</details>

## Changes Since August 2025

The last Roo Code Test that was worth publishing was Roo Code Test 5 in August 2025.

A bunch of models in that run had problems with keeping track of what's been done or waiting for user review. They would often proudly claim to have tested across various environments despite it not even working in the first place. Some would even claim to have impressive features despite no work of implementing aforementioned features.

This has gone down significantly across all models.
- MiniMax M2 still frequently claims to have done tests it hasn't done.
- GLM 4.6 sometimes does this. I feel like it's improved over GLM 4.5 but the difference isn't as big as the Kimi family.
- K2 Thinking doesn't claim to have tested when it hasn't done so. However, it tends to be too generous in accepting claims of subtasks. If the subtask ran the server once and I said the page loads, the subtask says tests pass. The top-level Orchestrator task sees a bunch of subtasks all claiming that tests pass (covering their asses) and claims that the project is fully tested and ready for deployment. This is still an improvement over the original K2, which was a blatant liar.
- Opus 4.5 is a massive change from Sonnet 4. Whereas Sonnet 4 would try to upsell itself at every opportunity, Opus 4.5 closes its tasks with a short description of what the features are. It's actually less enthusiastic than Gemini 3 Pro.

## Quirks

Unlike every model I've tested to date, GPT-5.2 will use a Roo Code question (and thus blocking Roo Code) in the top-level Orchestrator task to ask me what I saw when testing during a subtask. Every other model accepts the subtask's completion report as truth. This is obviously annoying if you want GPT-5.2 to run without requiring human intervention but I've never seen a model not trust its own subtasks before so this is interesting.

GPT-5.2 and Opus 4.5 used ws. All other models used Socket.io.

The top-level Orchestrator tasks of the models start their responses in oddly consistent ways.
- GPT-5.2: (no message; immediately starts with a tool call)
- Gemini 3 Pro: (no message; immediately starts with a tool call)
- Opus 4.5: This is a complex project requiring 2D, 3D, and 4D Pong games with multiplayer support, phone controls, and AI opponents. I'll break this down into manageable subtasks and coordinate specialized modes to build it. Let me first create a comprehensive todo list to track progress:
- K2 Thinking: I'll help you create this multi-dimensional Pong game project. Let me break this down into manageable steps and start with planning.
- GLM 4.6: I'll help you create the 2D, 3D, and 4D Pong game project under the glm folder. This is a complex multi-dimensional game project that will require careful planning and coordination across different specialties. Let me start by creating a comprehensive todo list to break down this complex task into manageable steps:
- MiniMax M2: I'll help you create this complex Pong game project under the minimax folder. This is a substantial project involving 2D, 3D, and 4D Pong with multiplayer support and phone controls. Let me break this down into manageable subtasks.

I'm gonna be honest: if Claude behaviour really is influencing open source models, this might be it. Devstral and MiMo use this format too.

To play devil's advocate, this behaviour cannot distinguish between these two cases:
- Open source model creators running Claude through vibe coding setups and training on its output
- Vibe coding logs (of which Claude is the most often used) being uploaded to the internet and collected as training data

It's entirely possible that the most likely continuation of the start of a vibe coding extension's prompt is a Claude-shaped response.

DeepSeek and Qwen families use "I need to", "We need to", or no message.

On the other hand, the GPT, Gemini, and Grok families all omit the message and get right into the tool call. I don't know if there is a common source of that behaviour or if they're just autistic and hate small talk, like me.

## Models Not Tested
- deepseek/deepseek-v3.2
- mistralai/devstral-2512
- xiaomi/mimo-v2-flash

From Roo Code Test 8 these models had difficulty using the Roo Code format. I didn't want to get them unstuck from a loop every few minutes.

- openai/gpt-5.1-codex

Strangely, I've never had good experiences with the Codex variants of OpenAI models. They lose so much planning and big picture ability compared to the base model (GPT-5.1). The base model is perfectly capable of using Roo Code. Continued training in OpenAI's Codex environment probably made these models brittle.

- x-ai/grok-code-fast-1

This one can use tools, but it has small model smell. It often misinterprets my goal or what it has done so far.

- qwen/qwen3-coder

I tested this in Roo Code Test 5. It's a good model (one of the three that made working Monopoly) but is weaker than the current generation. I hope Qwen drops a new coding model sometime.
