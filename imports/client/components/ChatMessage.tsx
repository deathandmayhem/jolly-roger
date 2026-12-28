import { decodeHTML } from "entities";
import type { MarkedToken, Token, Tokens } from "marked";
import { marked } from "marked";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import type { ChatMessageContentType } from "../../lib/models/ChatMessages";
import nodeIsImage from "../../lib/nodeIsImage";
import nodeIsMention from "../../lib/nodeIsMention";
import nodeIsRoleMention from "../../lib/nodeIsRoleMention";
import { radius, tokens } from "../rigging/styling/tokens";
import { MentionSpan } from "./FancyEditor";

// This file implements standalone rendering for the MessageElement format
// defined by FancyEditor, for use in the chat pane.

const EditedIndicator = styled.span`
  font-size: 11px;
  color: #888;
  font-style: italic;
  margin-left: 4px;
  user-select: none;
`;

const PreWrapSpan = styled.span`
  white-space: pre-wrap;
`;

const PreWrapParagraph = styled.p`
  display: inline;
  white-space: pre-wrap;
  margin-bottom: 0;
`;

const StyledBlockquote = styled.blockquote`
  border-left: 2px solid #88a;
  padding-left: 4px;
  margin-bottom: 0;
`;

const StyledCodeBlock = styled.code`
  white-space: pre-wrap;
  display: block;
  border-radius: 4px;
  padding: 4px;
  width: 100%;
  background-color: ${({ theme }) => theme.colors.codeBlockBackground};
  color: ${({ theme }) => theme.colors.codeBlockText};
  margin-bottom: 0;
`;

const ResponsiveImage = ({ src }: { src: string }) => {
  const [isLarge, setIsLarge] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const handleLoad = useCallback(() => {
    if (imgRef.current && containerRef.current) {
      const imgWidth = imgRef.current.naturalWidth;
      const containerWidth = containerRef.current.offsetWidth;
      setIsLarge(imgWidth > containerWidth);
    }
  }, []);

  // update on container resize
  useEffect(() => {
    const container = containerRef.current;
    const observer = container ? new ResizeObserver(() => handleLoad()) : null;

    if (observer && container) {
      observer.observe(container);
    }

    return () => {
      if (observer) observer.disconnect();
    };
  }, [handleLoad]);

  return (
    <div ref={containerRef} style={{ width: "100%" }}>
      {isLarge ? (
        <a href={src} target="_blank" rel="noopener noreferrer">
          <img
            ref={imgRef}
            src={src}
            onLoad={handleLoad}
            alt=""
            style={{
              width: "100%",
              height: "auto",
              display: "block",
              padding: "4px",
              border: `1px solid ${tokens.border}`,
              borderRadius: radius.md,
            }}
          />
        </a>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt=""
          onLoad={handleLoad}
          style={{
            display: "block",
          }}
        />
      )}
    </div>
  );
};

const isMarkedToken = <const T extends MarkedToken["type"]>(
  token: Token,
  type: T,
): token is MarkedToken & { type: T } => {
  return token.type === type;
};

// Renders a markdown token to React components.
const MarkdownToken = ({
  token,
  truncate,
}: {
  token: Token;
  // truncate only applies to this immediate node; it isn't propagated
  truncate?: boolean;
}) => {
  // NOTE: Marked's lexer encodes using HTML entities in the text; see:
  // https://github.com/markedjs/marked/discussions/1737
  // We need to decode the text since React will apply its own escaping.
  if (token.type === "text") {
    const text =
      truncate && token.raw.length > 100
        ? `${token.raw.slice(0, 100)}…`
        : token.raw;
    return <PreWrapSpan>{text}</PreWrapSpan>;
  } else if (token.type === "space") {
    return <PreWrapSpan>{token.raw}</PreWrapSpan>;
  } else if (isMarkedToken(token, "paragraph")) {
    // If the raw text includes a newline but the consumed text does not,
    // insert the additional space at the end.
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} />
    ));
    const decodedText = decodeHTML(token.text);
    if (token.raw.length > decodedText.length) {
      const trail = token.raw.slice(decodedText.length);
      if (trail.trim() === "") {
        const syntheticSpace: Tokens.Space = {
          type: "space",
          raw: trail,
        };
        children.push(
          <MarkdownToken key={children.length} token={syntheticSpace} />,
        );
      }
    }
    return <PreWrapParagraph>{children}</PreWrapParagraph>;
  } else if (isMarkedToken(token, "link")) {
    // If the link text and the href are identical, this is probably an auto-link, so truncate it
    const truncate = token.tokens.length === 1 && token.text === token.href;
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} truncate={truncate} />
    ));
    return (
      <a target="_blank" rel="noopener noreferrer" href={token.href}>
        {children}
      </a>
    );
  } else if (isMarkedToken(token, "blockquote")) {
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} />
    ));
    return <StyledBlockquote>{children}</StyledBlockquote>;
  } else if (isMarkedToken(token, "strong")) {
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} />
    ));
    if (token.raw.startsWith("__")) {
      return <u>{children}</u>;
    } else {
      return <strong>{children}</strong>;
    }
  } else if (isMarkedToken(token, "em")) {
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} />
    ));
    return <em>{children}</em>;
  } else if (isMarkedToken(token, "del")) {
    const children = token.tokens.map((t, i) => (
      <MarkdownToken key={i} token={t} />
    ));
    return <del>{children}</del>;
  } else if (token.type === "codespan") {
    const decodedText = decodeHTML(token.text);
    return <code>{decodedText}</code>;
  } else if (token.type === "code") {
    // Text in code blocks is _not_ encoded, so pass it through as is.
    return <StyledCodeBlock>{token.text}</StyledCodeBlock>;
  } else {
    // Unhandled token types: just return the raw string with pre-wrap.
    // This covers things like bulleted or numbered lists, which we explicitly
    // do not want to render semantically because markdown does terribly
    // surprising things with the numbers in ordered lists and only supporting
    // unordered lists would be confusing.
    return <PreWrapSpan>{token.raw}</PreWrapSpan>;
  }
};

const ChatMessage = ({
  message,
  displayNames,
  selfUserId,
  roles,
  isEdited,
}: {
  message: ChatMessageContentType;
  displayNames: Map<string, string>;
  selfUserId: string;
  roles: string[];
  isEdited?: boolean;
}) => {
  const { t } = useTranslation();
  const children = message.children.map((child, i) => {
    if (nodeIsMention(child)) {
      const displayName = displayNames.get(child.userId);
      return (
        <MentionSpan key={i} $isSelf={child.userId === selfUserId}>
          @{displayName ?? child.userId}
        </MentionSpan>
      );
    } else if (nodeIsRoleMention(child)) {
      const hasRole = roles.includes(child.roleId);
      return (
        <MentionSpan key={i} $isSelf={hasRole}>
          @{child.roleId}
        </MentionSpan>
      );
    } else if (nodeIsImage(child)) {
      return <ResponsiveImage key={i} src={child.url} />;
    } else {
      const tokensList = marked.lexer(child.text);
      return tokensList.map((token, j) => {
        return <MarkdownToken key={j} token={token} />;
      });
    }
  });

  return (
    <div>
      {children}
      {isEdited && (
        <EditedIndicator>{t("chat.edited", "(edited)")}</EditedIndicator>
      )}
    </div>
  );
};

export default ChatMessage;
