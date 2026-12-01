/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
  firstName?: string
  clientName?: string
  isTeam?: boolean
}

export const InviteEmail = ({ siteUrl, confirmationUrl, firstName = '', clientName = '', isTeam = false }: InviteEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>{clientName ? `Je eigen HIBE Hub-omgeving voor ${clientName} staat klaar.` : 'Welkom bij HIBE Hub. Maak je account aan om aan de slag te gaan.'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={`${siteUrl}/email/hibe-logo.png`} width="112" height="63" alt="HIBE" style={logo} />
        <Section style={card}>
          <Text style={eyebrow}>HIBE Hub</Text>
          <Heading style={heading}>Welkom bij HIBE Hub{firstName ? `, ${firstName}` : ''}</Heading>
          <Text style={text}>
            {isTeam ? 'Je bent toegevoegd aan het HIBE-team in HIBE Hub.' : <>
              {clientName ? <>Je bent uitgenodigd voor de omgeving van <strong>{clientName}</strong>.</> : 'Je bent uitgenodigd voor je eigen klantomgeving.'}
              {' '}Hier werk je samen met HIBE aan je content.
            </>}
          </Text>
          {!isTeam && <>
            <Text style={listHeading}>In HIBE Hub kun je:</Text>
            <Text style={listItem}>• Video's bekijken, goedkeuren of een wijziging vragen</Text>
            <Text style={listItem}>• Je contentmomenten en draaidagen zien</Text>
            <Text style={listItem}>• Scripts voor de volgende opnames lezen</Text>
            <Text style={listItem}>• Je branding en eerdere video's terugvinden</Text>
          </>}
          <Section style={action}>
            <Button href={confirmationUrl} style={button}>Account aanmaken</Button>
          </Section>
          <Text style={hint}>Met deze knop kies je je eigen wachtwoord. Daarna ben je direct ingelogd.</Text>
        </Section>
        <Text style={footer}>Verwachtte je deze uitnodiging niet? Dan kun je deze e-mail negeren.</Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Urbanist, Arial, sans-serif', padding: '28px 12px' }
const container = { maxWidth: '560px', margin: '0 auto' }
const logo = { display: 'block', margin: '0 0 24px' }
const card = { backgroundColor: '#F4F4F2', borderRadius: '12px', padding: '28px 24px' }
const eyebrow = { color: '#111111', backgroundColor: '#C8F135', borderRadius: '8px', display: 'inline-block', fontSize: '12px', fontWeight: 'bold' as const, padding: '5px 10px', margin: '0 0 18px' }
const heading = { color: '#111111', fontSize: '24px', lineHeight: '1.3', fontWeight: 'bold' as const, margin: '0 0 18px', overflowWrap: 'anywhere' as const }
const text = { color: '#535353', fontSize: '15px', lineHeight: '1.65', margin: '0 0 22px', overflowWrap: 'anywhere' as const }
const listHeading = { ...text, color: '#111111', fontWeight: 'bold' as const, margin: '0 0 12px' }
const listItem = { ...text, margin: '0 0 9px' }
const action = { margin: '26px 0 14px' }
const button = { backgroundColor: '#111111', color: '#ffffff', borderRadius: '8px', fontSize: '15px', fontWeight: 'bold' as const, padding: '14px 22px', textDecoration: 'none' }
const hint = { ...text, fontSize: '13px', margin: '0' }
const footer = { color: '#6b6b6b', fontSize: '12px', lineHeight: '1.6', margin: '20px 4px 0' }