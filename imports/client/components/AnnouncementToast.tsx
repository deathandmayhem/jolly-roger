import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import Toast from "../rigging/Toast";
import CalendarTime from "./CalendarTime";
import Markdown from "./Markdown";

const StyledNotificationTimestamp = styled.small`
  text-align: end;
`;

const StyledToast = styled(Toast)`
  ${({ theme }) => css`
    background-color: ${theme.colors.announcementToastBackground};
    color: ${theme.colors.announcementToastText};
    border: 1px solid ${theme.colors.announcementToastBorder};
  `}
`;

const AnnouncementToast = ({
  displayName,
  message,
  createdAt,
  onClose,
  className,
  style,
}: {
  displayName: string;
  message: string;
  createdAt: Date;
  onClose?: () => void;
  className?: string;
  style?: CSSProperties;
}) => {
  const { t } = useTranslation();

  return (
    <StyledToast className={className} style={style} onClose={onClose}>
      <Toast.Header closeButton={!!onClose}>
        <strong>
          {t("announcements.heading", "Announcement from {{name}}", {
            name: displayName,
          })}
        </strong>
        <StyledNotificationTimestamp>
          <CalendarTime date={createdAt} />
        </StyledNotificationTimestamp>
      </Toast.Header>
      <Toast.Body>
        <Markdown text={message} />
      </Toast.Body>
    </StyledToast>
  );
};

export default AnnouncementToast;
