"use client";

import { useChat } from "@ai-sdk/react";
import { Bubble, BubbleContent } from "@party.tf/ui/components/bubble";
import { Button } from "@party.tf/ui/components/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@party.tf/ui/components/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from "@party.tf/ui/components/input-group";
import {
	Message,
	MessageContent as MessageBody,
	MessageHeader,
} from "@party.tf/ui/components/message";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from "@party.tf/ui/components/message-scroller";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@party.tf/ui/components/tooltip";
import { DefaultChatTransport } from "ai";
import {
	ArrowUpIcon,
	Loader2,
	MessageCircleDashedIcon,
	RotateCwIcon,
} from "lucide-react";
import {
	type ChangeEvent,
	type FormEvent,
	type KeyboardEvent,
	useCallback,
	useState,
} from "react";
import { Streamdown } from "streamdown";

import { ENV } from "../../env";

export default function AIPage() {
	const [input, setInput] = useState("");
	const { messages, sendMessage, status, setMessages } = useChat({
		transport: new DefaultChatTransport({
			api: `${ENV.NEXT_PUBLIC_SERVER_URL}/ai`,
		}),
	});
	const isSending = status === "submitted" || status === "streaming";

	const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const text = input.trim();
		if (!text || isSending) {
			return;
		}
		sendMessage({ text });
		setInput("");
	};

	const handlePromptChange = useCallback(
		(e: ChangeEvent<HTMLTextAreaElement>) => setInput(e.target.value),
		[]
	);

	const handlePromptKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			e.currentTarget.form?.requestSubmit();
		}
	};

	const resetConversation = () => {
		setInput("");
		setMessages([]);
	};

	return (
		<MessageScrollerProvider>
			<div className="flex h-full min-h-0 w-full flex-col">
				<header className="shrink-0 border-b px-4 py-3">
					<div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
						<div className="min-w-0">
							<h1 className="font-medium text-sm">New Chat</h1>
							<p className="text-muted-foreground text-xs/relaxed">
								How can I help you today?
							</p>
						</div>
						<div className="shrink-0">
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											aria-label="Reset conversation"
											disabled={isSending}
											onClick={resetConversation}
											size="icon-sm"
											type="button"
											variant="outline"
										/>
									}
								>
									<RotateCwIcon />
								</TooltipTrigger>
								<TooltipContent>Reset</TooltipContent>
							</Tooltip>
						</div>
					</div>
				</header>
				<main className="min-h-0 flex-1">
					{messages.length === 0 && !isSending ? (
						<Empty className="mx-auto h-full max-w-3xl px-4">
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<MessageCircleDashedIcon />
								</EmptyMedia>
								<EmptyTitle>Morning, party.tf!</EmptyTitle>
								<EmptyDescription>
									What are we working on today?
								</EmptyDescription>
							</EmptyHeader>
						</Empty>
					) : (
						<MessageScroller>
							<MessageScrollerViewport>
								<MessageScrollerContent
									aria-busy={isSending}
									className="mx-auto w-full max-w-3xl px-4 py-6"
								>
									{messages.map((message) => {
										const isUser = message.role === "user";

										return (
											<MessageScrollerItem
												key={message.id}
												scrollAnchor={isUser}
											>
												<Message align={isUser ? "end" : "start"}>
													<MessageBody>
														<MessageHeader>
															{isUser ? "You" : "AI Assistant"}
														</MessageHeader>
														<Bubble
															align={isUser ? "end" : "start"}
															variant={isUser ? "default" : "secondary"}
														>
															<BubbleContent>
																{message.parts?.map((part, index) => {
																	if (part.type === "text") {
																		return (
																			<Streamdown
																				isAnimating={
																					status === "streaming" &&
																					message.role === "assistant"
																				}
																				// biome-ignore lint/suspicious/noArrayIndexKey: AI SDK message parts have no id; parts are append-only so the index is stable
																				key={index}
																			>
																				{part.text}
																			</Streamdown>
																		);
																	}
																	return null;
																})}
															</BubbleContent>
														</Bubble>
													</MessageBody>
												</Message>
											</MessageScrollerItem>
										);
									})}
									{status === "submitted" && (
										<MessageScrollerItem>
											<Message align="start">
												<MessageBody>
													<Bubble variant="secondary">
														<BubbleContent className="flex items-center gap-2">
															<Loader2 className="size-3.5 animate-spin" />
															<span className="shimmer">Thinking...</span>
														</BubbleContent>
													</Bubble>
												</MessageBody>
											</Message>
										</MessageScrollerItem>
									)}
									<MessageScrollerItem scrollAnchor />
								</MessageScrollerContent>
							</MessageScrollerViewport>
							<MessageScrollerButton />
						</MessageScroller>
					)}
				</main>
				<footer className="shrink-0 border-t px-4 py-3">
					<div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
						<form className="w-full" onSubmit={handleSubmit}>
							<InputGroup>
								<InputGroupTextarea
									autoComplete="off"
									autoFocus
									className="max-h-32 min-h-14"
									disabled={isSending}
									name="prompt"
									onChange={handlePromptChange}
									onKeyDown={handlePromptKeyDown}
									placeholder="Type your message..."
									rows={1}
									value={input}
								/>
								<InputGroupAddon align="block-end" className="pt-1">
									<InputGroupButton
										className="ml-auto"
										disabled={isSending || !input.trim()}
										size="icon-sm"
										type="submit"
										variant="default"
									>
										{isSending ? (
											<Loader2 className="animate-spin" />
										) : (
											<ArrowUpIcon />
										)}
										<span className="sr-only">Send</span>
									</InputGroupButton>
								</InputGroupAddon>
							</InputGroup>
						</form>
					</div>
				</footer>
			</div>
		</MessageScrollerProvider>
	);
}
