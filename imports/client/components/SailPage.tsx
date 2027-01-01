import { faEraser } from "@fortawesome/free-solid-svg-icons/faEraser";
import { faSkullCrossbones } from "@fortawesome/free-solid-svg-icons/faSkullCrossbones";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import Select from "react-select";
import styled, { css, ThemeProvider, useTheme } from "styled-components";
import { useBreadcrumb } from "../hooks/breadcrumb";
import { useGridOverlayState } from "../hooks/persisted-state";
import useDocumentTitle from "../hooks/useDocumentTitle";
import Alert from "../rigging/Alert";
import Badge from "../rigging/Badge";
import Button from "../rigging/Button";
import ButtonGroup from "../rigging/ButtonGroup";
import Details from "../rigging/Details";
import Dropdown from "../rigging/Dropdown";
import DropdownItem from "../rigging/DropdownItem";
import DropdownMenu from "../rigging/DropdownMenu";
import DropdownToggle from "../rigging/DropdownToggle";
import FormCheck from "../rigging/FormCheck";
import FormControl from "../rigging/FormControl";
import FormGroup from "../rigging/FormGroup";
import FormLabel from "../rigging/FormLabel";
import FormSelect from "../rigging/FormSelect";
import FormText from "../rigging/FormText";
import InputGroup from "../rigging/InputGroup";
import ListGroup from "../rigging/ListGroup";
import ListGroupItem from "../rigging/ListGroupItem";
import Modal from "../rigging/Modal";
import OverlayTrigger from "../rigging/OverlayTrigger";
import Popover from "../rigging/Popover";
import ProgressBar from "../rigging/ProgressBar";
import Tab from "../rigging/Tab";
import Table from "../rigging/Table";
import Tabs from "../rigging/Tabs";
import Toast from "../rigging/Toast";
import ToggleButton from "../rigging/ToggleButton";
import ToggleButtonGroup from "../rigging/ToggleButtonGroup";
import Tooltip from "../rigging/Tooltip";
import type { Theme } from "../theme";
import { darkTheme, lightTheme } from "../theme";
import { mediaBreakpointDown } from "./styling/responsive";

const Panels = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  ${mediaBreakpointDown(
    "md",
    css`
      grid-template-columns: 1fr;
    `,
  )}
`;

const Panel = styled.div`
  min-width: 0;
  padding: 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
`;

const Section = styled.section`
  margin-bottom: 32px;
`;

const Specimens = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
`;

const variants = [
  "primary",
  "secondary",
  "success",
  "info",
  "warning",
  "danger",
  "light",
  "dark",
] as const;

const buttonVariants = [
  ...variants,
  "outline-primary",
  "outline-secondary",
  "outline-info",
  "outline-danger",
  "link",
] as const;

const ButtonSpecimens = () => {
  const id = useId();
  const [choice, setChoice] = useState("port");
  return (
    <>
      <Section>
        <h2>Button</h2>
        <Specimens>
          {buttonVariants.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </Specimens>
        <h3>Active</h3>
        <Specimens>
          {buttonVariants.map((variant) => (
            <Button key={variant} variant={variant} active>
              {variant}
            </Button>
          ))}
        </Specimens>
        <h3>Disabled</h3>
        <Specimens>
          {buttonVariants.map((variant) => (
            <Button key={variant} variant={variant} disabled>
              {variant}
            </Button>
          ))}
        </Specimens>
        <h3>Sizes</h3>
        <Specimens>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button size="sm" aria-label="Small icon">
            <FontAwesomeIcon icon={faSkullCrossbones} />
          </Button>
          <Button aria-label="Default icon">
            <FontAwesomeIcon icon={faSkullCrossbones} />
          </Button>
        </Specimens>
      </Section>
      <Section>
        <h2>ButtonGroup and ToggleButtonGroup</h2>
        <Specimens>
          <ButtonGroup>
            <Button variant="secondary">Bow</Button>
            <Button variant="secondary">Midship</Button>
            <Button variant="secondary">Stern</Button>
          </ButtonGroup>
          <ToggleButtonGroup
            name={`${id}-toggle`}
            value={choice}
            onChange={setChoice}
          >
            <ToggleButton
              id={`${id}-port`}
              variant="outline-secondary"
              value="port"
            >
              Port
            </ToggleButton>
            <ToggleButton
              id={`${id}-starboard`}
              variant="outline-secondary"
              value="starboard"
            >
              Starboard
            </ToggleButton>
          </ToggleButtonGroup>
        </Specimens>
      </Section>
    </>
  );
};

const FormSpecimens = () => {
  const id = useId();
  const { reactSelectTheme } = useTheme();
  return (
    <Section>
      <h2>Forms</h2>
      <FormGroup controlId={`${id}-text`}>
        <FormLabel>FormControl</FormLabel>
        <FormControl type="text" placeholder="Ahoy" />
        <FormText>FormText sits below the control.</FormText>
      </FormGroup>
      <FormGroup controlId={`${id}-disabled`}>
        <FormLabel>Disabled</FormLabel>
        <FormControl type="text" disabled value="Marooned" />
      </FormGroup>
      <FormGroup controlId={`${id}-invalid`}>
        <FormLabel>Invalid</FormLabel>
        <FormControl type="text" isInvalid defaultValue="Landlubber" />
      </FormGroup>
      <FormGroup controlId={`${id}-textarea`}>
        <FormLabel>Textarea</FormLabel>
        <FormControl as="textarea" rows={3} />
      </FormGroup>
      <FormGroup controlId={`${id}-select`}>
        <FormLabel>FormSelect</FormLabel>
        <FormSelect>
          <option>Doubloons</option>
          <option>Pieces of eight</option>
        </FormSelect>
      </FormGroup>
      <FormGroup>
        <FormLabel htmlFor={`${id}-react-select`}>react-select</FormLabel>
        <Select
          inputId={`${id}-react-select`}
          theme={reactSelectTheme}
          options={[
            { value: "gonzo", label: "Gonzo" },
            { value: "rizzo", label: "Rizzo" },
          ]}
        />
      </FormGroup>
      <FormGroup controlId={`${id}-input-group`}>
        <FormLabel>InputGroup</FormLabel>
        <InputGroup>
          <FormControl type="text" placeholder="Search" />
          <Button variant="secondary" aria-label="Clear">
            <FontAwesomeIcon icon={faEraser} />
          </Button>
        </InputGroup>
      </FormGroup>
      <FormCheck id={`${id}-check`} label="FormCheck" />
      <FormCheck
        id={`${id}-radio`}
        type="radio"
        name={`${id}-radio`}
        label="FormCheck radio"
      />
      <FormCheck id={`${id}-switch`} type="switch" label="FormCheck switch" />
    </Section>
  );
};

const DisplaySpecimens = () => (
  <>
    <Section>
      <h2>Alert</h2>
      {variants.map((variant) => (
        <Alert key={variant} variant={variant}>
          {variant}
        </Alert>
      ))}
      <Alert variant="info" dismissible>
        dismissible
      </Alert>
    </Section>
    <Section>
      <h2>Badge</h2>
      <Specimens>
        {variants.map((variant) => (
          <Badge key={variant} bg={variant}>
            {variant}
          </Badge>
        ))}
      </Specimens>
    </Section>
    <Section>
      <h2>Table</h2>
      <Table hover size="sm">
        <thead>
          <tr>
            <th>Name</th>
            <th>Rank</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Smollett</td>
            <td>Captain</td>
          </tr>
          <tr>
            <td>Arrow</td>
            <td>First mate</td>
          </tr>
        </tbody>
      </Table>
    </Section>
    <Section>
      <h2>ListGroup</h2>
      <ListGroup>
        <ListGroupItem>Hoist</ListGroupItem>
        <ListGroupItem action>Belay (action)</ListGroupItem>
      </ListGroup>
    </Section>
    <Section>
      <h2>ProgressBar</h2>
      <ProgressBar now={60} />
    </Section>
    <Section>
      <h2>Toast</h2>
      <Toast>
        <Toast.Header>
          <strong>Land ho</strong>
        </Toast.Header>
        <Toast.Body>There&apos;s an island off the port bow.</Toast.Body>
      </Toast>
    </Section>
  </>
);

const DisclosureSpecimens = () => {
  const [tab, setTab] = useState("map");
  return (
    <Section>
      <h2>Tabs and Details</h2>
      <Tabs activeKey={tab} onSelect={setTab}>
        <Tab eventKey="map" title="Map">
          X marks the spot.
        </Tab>
        <Tab eventKey="compass" title="Compass">
          North, probably.
        </Tab>
      </Tabs>
      <h3>Details</h3>
      <Details summary="Hold">Mostly limes.</Details>
    </Section>
  );
};

// These all render into document.body, so they use the theme of the whole page
// instead of the panel's.
const OverlaySpecimens = () => {
  const id = useId();
  const [showModal, setShowModal] = useState(false);
  const hide = () => setShowModal(false);
  return (
    <Section>
      <h2>Overlays</h2>
      <Specimens>
        <OverlayTrigger
          placement="top"
          overlay={<Tooltip id={`${id}-tooltip`}>Shiver me timbers</Tooltip>}
        >
          <Button variant="secondary">Tooltip</Button>
        </OverlayTrigger>
        <OverlayTrigger
          placement="bottom"
          trigger={["click"]}
          overlay={
            <Popover>
              <Popover.Header>Popover</Popover.Header>
              <Popover.Body>Click anywhere else to close.</Popover.Body>
            </Popover>
          }
        >
          <Button variant="secondary">Popover</Button>
        </OverlayTrigger>
        <Dropdown>
          <DropdownToggle variant="secondary">Dropdown</DropdownToggle>
          <DropdownMenu>
            <DropdownItem>Item</DropdownItem>
            <DropdownItem active>Active item</DropdownItem>
          </DropdownMenu>
        </Dropdown>
        <Button variant="secondary" onClick={() => setShowModal(true)}>
          Modal
        </Button>
      </Specimens>
      <Modal show={showModal} onHide={hide}>
        <Modal.Header closeButton>
          <Modal.Title>Modal</Modal.Title>
        </Modal.Header>
        <Modal.Body>Dead men tell no tales.</Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={hide}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </Section>
  );
};

const ThemedPanel = ({
  theme,
  children,
}: {
  theme: Theme;
  children: ReactNode;
}) => (
  <ThemeProvider theme={theme}>
    <Panel data-theme={theme.basicMode}>{children}</Panel>
  </ThemeProvider>
);

// Shows every rigging component in both themes, so that we can see the effects
// of changing one. It's for developers, so it isn't linked from the UI or
// translated.
const SailPage = () => {
  useBreadcrumb({ title: "Sail", path: "/sail" });
  useDocumentTitle("Sail :: Jolly Roger");
  const [showGrid, setShowGrid] = useGridOverlayState();
  const gridId = useId();
  return (
    <>
      <h1>Sail</h1>
      <p>Everything that our rigging holds up.</p>
      <Specimens>
        <FormCheck
          id={gridId}
          label="Show an 8px grid on every page (Alt+Shift+G in development)"
          checked={showGrid}
          onChange={(e) => setShowGrid(e.target.checked)}
        />
      </Specimens>
      <Panels>
        {[lightTheme, darkTheme].map((theme) => (
          <ThemedPanel key={theme.basicMode} theme={theme}>
            <ButtonSpecimens />
            <FormSpecimens />
            <DisplaySpecimens />
            <DisclosureSpecimens />
            <OverlaySpecimens />
          </ThemedPanel>
        ))}
      </Panels>
    </>
  );
};

export default SailPage;
