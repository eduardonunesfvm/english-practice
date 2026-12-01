---
name: "English practice interface"
description: "Sistema visual da interface de prática de inglês por conversa."
colors:
  conversation-green: "#153f3c"
  resting-green: "#315d55"
  forest-ink: "#203d38"
  muted-forest: "#385950"
  warm-ivory: "#fff4d8"
  warm-surface: "#fffaf0"
  mint-wash: "#e5f1e4"
  sage-line: "#b8c9b9"
  turn-mint: "#62c5a8"
  turn-gold: "#e7b735"
  learner-coral: "#ca4b2c"
  error-red: "#9f3424"
  focus-teal: "#0d7160"
typography:
  display:
    fontFamily: '"DM Sans", "Segoe UI", sans-serif'
    fontSize: "27px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  headline:
    fontFamily: '"DM Sans", "Segoe UI", sans-serif'
    fontSize: "25px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"DM Sans", "Segoe UI", sans-serif'
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: '"DM Sans", "Segoe UI", sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: '"DM Sans", "Segoe UI", sans-serif'
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  control: "8px"
  annotation: "10px"
  panel: "12px"
  circle: "50%"
spacing:
  compact: "8px"
  control: "12px"
  group: "16px"
  section: "24px"
  page-gutter: "34px"
components:
  button-primary:
    backgroundColor: "{colors.conversation-green}"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "46px"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "#205d52"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "46px"
  button-disabled:
    backgroundColor: "#56766d"
    textColor: "#ecf2e9"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "46px"
  button-quiet:
    textColor: "{colors.conversation-green}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  form-control:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "46px"
  status-chip:
    backgroundColor: "#e1f1e6"
    textColor: "{colors.conversation-green}"
    padding: "7px 10px"
  turn-indicator:
    rounded: "{rounded.circle}"
    size: "58px"
  message-bubble:
    backgroundColor: "{colors.warm-surface}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.panel}"
    padding: "16px 18px"
  message-bubble-learner:
    backgroundColor: "{colors.mint-wash}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.panel}"
    padding: "16px 18px"
  correction-note:
    backgroundColor: "{colors.mint-wash}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.annotation}"
    padding: "14px"
  objective-panel:
    backgroundColor: "{colors.mint-wash}"
    textColor: "{colors.forest-ink}"
    padding: "30px 25px"
---

# Design System: English practice interface

## Overview

**Creative North Star: "Clube de Conversação"**

The selected direction presents English practice as a low-pressure written exchange guided by turns. The grammar objective stays visible beside the conversation, so the session feels focused without turning into a generic chat or a rule sheet.

The club reference lives in the circular turn marker and the clear handoff between learner and tutor. The interface does not imply that a human teacher is present, and the working label “English practice” is not a final product name.

**Key Characteristics:**
- Warm ivory work surface with a deep green shell.
- Mint separates selected or explanatory areas; gold marks the active turn.
- A circular marker follows the floor between the learner’s composer and the tutor’s thinking state.
- Common browser controls remain plain, readable, and keyboard accessible.

## Colors

The palette keeps conversation areas quiet and gives each accent one clear job.

### Primary
- **Verde de conversa:** the deep shell, primary action, and strongest text contrast.
- **Verde repousado:** secondary text and quiet labels.
- **Menta de seleção:** selection and supportive accents.

### Neutral
- **Marfim quente:** the global reading surface and primary-action text.
- **Papel claro:** inputs and tutor messages.
- **Lavagem de menta:** grammar focus and correction surfaces.
- **Tinta de floresta** and **Texto verde suave:** body and secondary text.
- **Linha sálvia:** dividers and field boundaries.

### Attention and focus
- **Dourado de turno:** the active-floor marker.
- **Coral de fala:** the learner’s speaker marker.
- **Vermelho de erro:** recoverable request errors.
- **Teal de foco:** visible keyboard focus.

## Typography

- **Display Font:** DM Sans (with Segoe UI, sans-serif fallback)
- **Body Font:** DM Sans (with Segoe UI, sans-serif fallback)
**Label/Mono Font:** DM Sans for labels; no monospace face is used.

**Character:** A compact, unembellished sans-serif keeps grammar examples and corrections easy to scan. The same locally hosted variable family carries headings, messages, and controls without introducing a second visual voice.

### Hierarchy
- **Display** (600, 27px, 1.25): empty-state and session-summary headings.
- **Headline** (600, 25px, 1.2): setup heading.
- **Title** (600, 22px, 1.25): conversation heading.
- **Body** (400, 15px, 1.65): tutor, learner, and explanatory copy; smaller helper text is 12–14px.
- **Label** (500, 13px, 1.4): field labels and settings captions.

## Layout

At wide desktop sizes, a 64px rail sits beside a 258px conversation-history panel, a flexible conversation workspace, and a 270px grammar-focus panel. Theme and level selection live in the focus panel before a practice starts. At 1180px and below, the focus panel spans a row beneath the history and conversation columns. At 720px and below, the order becomes top bar, practice setup or objective, then conversation; history opens as a dismissible side drawer, and the start control stays with setup. Starting on a narrow screen moves the viewport to the conversation. The conversation area also scrolls to keep the newest turn visible.

The signed-out state is a separate entry screen, not another chat column. It pairs a concise explanation of the practice with a compact sign-in or registration card; on narrow screens these stack in reading order. Account mode switches use ordinary buttons with pressed state, and errors appear beside the form as live feedback. Registration tells people that e-mail confirmation and password recovery are not available yet.

The outer gutter is 34px on desktop, 25px below the wide breakpoint, and 20px on narrow screens. Inputs and buttons are 46px tall. Text groups are kept concise; message bubbles cap at 620px, and the setup description at 430px.

## Elevation & Depth

The interface uses tinted surfaces and one-pixel dividers to separate regions. It has no drop-shadow vocabulary. The only inset shadow is the paired ring inside an active-turn marker; it distinguishes state, not elevation.

## Shapes

Controls use gently rounded 8px corners. Correction notes use 10px corners; message and error surfaces use the shared 12px radius. The active marker is circular, with its form reserved for the turn state.

## Components

### Buttons
Buttons are quiet and direct. The primary action uses the conversation-green surface with warm-ivory text (46px tall, 18px horizontal padding, 8px corners). Hover deepens the green; disabled buttons use a softened green and remain readable. A visible 3px focus outline offsets the active control.

### Inputs / Fields
Selects and the message composer share a light surface, dark text, and fine border. Fields are 46px tall with 8px corners. The keyboard focus state uses the teal focus ring.

### Session status
The status is a compact bordered label. Active sessions invert to deep green with warm-ivory text; the initial “Pronta para começar” status uses a light mint field.

### Conversation and correction
Messages use a warm-surface tutor bubble and a soft-mint learner bubble, with speaker labels and a small circular dot. The latest turn arrives once; a short correction separates the original phrase, suggestion, and Portuguese explanation. The gold ring follows the active speaker’s turn.

### Grammar objective
The objective panel uses the mint wash without a surrounding card border or shadow. It keeps concept name, short description, grammar pattern, example, and level aligned in one area.

## Do's and Don'ts

### Do:
- **Do** keep the selected grammar concept visible while the person practices.
- **Do** show the gold turn marker only for the current floor; keep the learner and tutor labels distinct.
- **Do** keep the selected grammar concept visible while practicing and show the saved history beside the conversation on wide screens.
- **Do** keep the mobile order as setup or objective followed by the conversation; history opens in a keyboard-dismissible drawer.
- **Do** explain that conversations remain saved in the account until deleted, that requested content passes through the project service and OpenAI, and that provider data policies still apply.

### Don't:
- **Don't** add avatars, rankings, or signals that suggest a live human teacher; the chosen direction is turn-based and written.
- **Don't** treat “English practice” as a decided product name.
- **Don't** present voice practice as implemented; written history and individual accounts are implemented.
