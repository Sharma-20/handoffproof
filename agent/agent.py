"""Fetch Agent Chat Protocol adapter. Running this registers/publishes the agent."""
import os
from pathlib import Path
from unittest.mock import patch
from dotenv import load_dotenv
from uagents import Agent, Context, Protocol
from uagents.registration import AlmanacApiRegistrationPolicy
import uagents.asgi
from uagents_core.contrib.protocols.chat import ChatMessage, ChatAcknowledgement, TextContent, chat_protocol_spec
from bridge import API, Workflow, strip_routing_mention


def build_agent():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    seed = os.getenv("HANDOFFPROOF_AGENT_SEED")
    if not seed:
        raise RuntimeError("Set a private HANDOFFPROOF_AGENT_SEED before registering this agent.")
    workflow = Workflow(API(os.getenv("HANDOFFPROOF_API_URL", "http://127.0.0.1:4387")),
                        planner=os.getenv("HANDOFFPROOF_AGENT_PLANNER", "rules"))
    # The mailbox receives remote traffic; the local inspector needs no LAN exposure.
    uagents.asgi.HOST = "127.0.0.1"
    # uagents 0.25.5 unconditionally queries chain contract versions during
    # construction, without a gRPC deadline. This API-only agent never uses the
    # contract. Scope the compatibility override to construction; preserve the
    # normal identity, signed mailbox authentication and API registration.
    with patch("uagents.agent.get_almanac_contract", return_value=None):
        agent = Agent(name="HandoffProof", seed=seed, port=8001, mailbox=True,
                      description="Check website requirements with browser evidence. Review a checklist, confirm it, and receive honest pass/fail/unverified results.",
                      readme_path=str(Path(__file__).with_name("README.md")),
                      registration_policy=AlmanacApiRegistrationPolicy(),
                      publish_agent_details=True)
    protocol = Protocol(spec=chat_protocol_spec)

    @protocol.on_message(ChatMessage)
    async def message(ctx: Context, sender: str, msg: ChatMessage):
        await ctx.send(sender, ChatAcknowledgement(acknowledged_msg_id=msg.msg_id))
        key = (sender, str(ctx.session))
        # A redelivered message must not execute a second browser run.
        receipt = f"receipt:{sender}:{msg.msg_id}"
        cached = ctx.storage.get(receipt)
        if cached:
            await ctx.send(sender, ChatMessage(content=[TextContent(type="text", text=cached)]))
            return
        text = "\n".join(block.text for block in msg.content if isinstance(block, TextContent))
        text = strip_routing_mention(text, ctx.agent.address)
        response = await workflow.handle(key, text)
        ctx.storage.set(receipt, response)
        await ctx.send(sender, ChatMessage(content=[TextContent(type="text", text=response)]))

    @protocol.on_message(ChatAcknowledgement)
    async def acknowledgement(ctx: Context, sender: str, msg: ChatAcknowledgement):
        pass

    agent.include(protocol, publish_manifest=True)
    return agent


if __name__ == "__main__":
    build_agent().run()
