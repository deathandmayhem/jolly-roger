import { useTracker } from "meteor/react-meteor-data";
import type React from "react";
import styled from "styled-components";
import lookupUrl from "../lookupUrl";
import Container from "../rigging/Container";

const Jumbotron = styled.div`
  padding-top: 2rem;
  padding-bottom: 2rem;
  background-color: ${({ theme }) => theme.colors.jumbotronBackground};
  border-radius: 0.3rem;
`;

const Image = styled.img`
  display: block;
  margin-inline: auto;
  max-width: 50%;
`;

const Content = styled.div`
  max-width: 540px;
  margin-inline: auto;
`;

const SplashPage = ({ children }: { children: React.ReactNode }) => {
  const { heroSrc, heroSrc2x } = useTracker(() => {
    return {
      heroSrc: lookupUrl("hero.png"),
      heroSrc2x: lookupUrl("hero@2x.png"),
    };
  }, []);

  return (
    <Container>
      <Jumbotron>
        <Container>
          <Image src={heroSrc} srcSet={`${heroSrc} 1x, ${heroSrc2x} 2x`} />
          <Content>{children}</Content>
        </Container>
      </Jumbotron>
    </Container>
  );
};

export default SplashPage;
