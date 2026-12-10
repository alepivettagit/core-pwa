# Core - Domain Glossary

Core è una Progressive Web App (PWA) modulare e unificata per la gestione integrata della vita personale: organizzazione delle attività settimanali, liste collaborative, tracciamento finanziario e schede di allenamento.

## Language

### Sistema e Architettura

**Core**:
L'applicazione web progressiva centrale che unifica tutti i moduli funzionali sotto una singola identità utente e un unico database Firebase.
_Avoid_: Gestionale generico, App suite

**Modulo**:
Una delle quattro macro-aree funzionali dell'applicazione ("Liste", "Impegni", "Palestra", "Portafoglio"), attivabile o disattivabile dall'utente.
_Avoid_: Pagina, Tab, Sotto-app

**Home Hub**:
La schermata principale di benvenuto che aggrega in una vista sintetica ("Oggi") i widget dei moduli attualmente abilitati dall'utente.
_Avoid_: Home generica, Dashboard vuota

**Profilo Utente**:
Il record su Firestore che associa all'identità Firebase Auth dell'utente il nickname, l'elenco dei moduli abilitati e i riferimenti alle risorse personali e condivise.
_Avoid_: Account generico

---

### Modulo Liste

**Lista Condivisa**:
Una raccolta collaborativa di voci o elementi sincronizzata in tempo reale, accessibile a uno o più utenti tramite un codice alfanumerico univoco.
_Avoid_: Shopping list, To-do list generica

**Elemento Lista**:
Una singola voce all'interno di una Lista Condivisa, dotata di titolo, eventuale nota, stato di completamento e autore.
_Avoid_: Item, Task

---

### Modulo Impegni

**Impegno**:
Un'attività o promemoria pianificato per uno specifico giorno del calendario e associato a una determinata fascia oraria.
_Avoid_: Evento generico, Promemoria non calendarizzato

**Fascia Oraria (Slot)**:
Uno dei tre blocchi temporali predefiniti della giornata: Mattina, Pomeriggio (Pome) o Sera.
_Avoid_: Categoria temporale, Orario libero

---

### Modulo Portafoglio

**Conto**:
Un portafoglio o conto finanziario distinto (es. Conto Corrente, Contanti, Carta Prepagata, Risparmi) con proprio saldo iniziale e valuta.
_Avoid_: Portafoglio, Saldo singolo

**Transazione**:
Un movimento finanziario registrato su uno specifico Conto, classificato come Entrata o Uscita e associato a una Categoria, data e importo.
_Avoid_: Spesa generica, Pagamento

**Categoria**:
La classificazione tematica di una Transazione (es. Spesa, Svago, Stipendio), dotata di icona e colore distintivo.
_Avoid_: Tag, Gruppo

---

### Modulo Palestra

**Scheda di Allenamento**:
Un piano strutturato di allenamento organizzato per giorni o gruppi muscolari (split), contenente una sequenza ordinata di Esercizi consultabile e modificabile, condivisibile con altri utenti tramite codice.
_Avoid_: Routine interattiva, Workout log

**Esercizio**:
Un singolo esercizio all'interno di una Scheda di Allenamento, specificato con nome, numero di Serie, Ripetizioni, Peso (kg) e note tecniche.
_Avoid_: Movimento, Attività fisica
