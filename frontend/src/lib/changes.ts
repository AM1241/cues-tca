/**
 * Changes waiting for the operator's approval (asked for on 2026-12-17).
 *
 * A change listed here with `released: false` exists in the live code but is
 * shown only to accounts with editors.preview = true (0037), and only while
 * their preview switch is on. Everyone else sees the screens as they were.
 * In preview, every part of it is framed in the change's colour, labelled
 * with its step and date, and explained on hover — in Greek, because the
 * person reading these is the operator.
 *
 * To release a change to everyone: set `released: true` and deploy. The
 * frames disappear with it. Later, the old code paths it replaced can go.
 */

export type ChangeId = 'scoring-criteria'

export type ChangeItem = {
  /** Short name of the piece, as the panel lists it. */
  title: string
  /** What it does and why, in plain Greek, shown on hover. */
  explain: string
  /** Where it lives, so the panel can take the operator there. */
  route: string
  /** ISO day, when the piece came later than the change itself. */
  added?: string
}

export type Change = {
  id: ChangeId
  step: number
  title: string
  /** ISO day the change was built. */
  date: string
  /** Frame and label colour. One per change, never reused. */
  color: string
  released: boolean
  summary: string
  items: Record<string, ChangeItem>
  /** What changed without anything new on screen, so it cannot be framed. */
  behaviour: string[]
}

export const CHANGES: Change[] = [
  {
    id: 'scoring-criteria',
    step: 1,
    title: 'Κριτήρια βαθμολόγησης',
    date: '2026-12-17',
    color: '#7c3aed',
    released: false,
    summary:
      'Τα θέματα των Ρυθμίσεων μετράνε πλέον στη βαθμολογία (το πρόβλημα που ανέφερε ο Gabriele στις 15/12), ' +
      'και κάθε βαθμός δείχνει με ποια κριτήρια βγήκε, ώστε να ξέρετε τι συγκρίνεται με τι. ' +
      'Από 21/12: μόνο posts με βαθμό από τα τρέχοντα κριτήρια προχωρούν σε Topics και carousel, ώστε να μην ανακατεύονται κριτήρια.',
    items: {
      'rating-strip': {
        title: 'Λωρίδα «Scoring criteria» (Rating)',
        route: '/posts',
        explain:
          'Δείχνει με ποια θέματα (και περιγραφές), ποιο domain και ποιο κατώφλι βαθμολογεί τώρα το εργαλείο, και από πότε. ' +
          'Από κάτω, για την περίοδο που κοιτάτε: πράσινο = posts με βαθμό από τα τρέχοντα κριτήρια, πορτοκαλί = με βαθμό από ' +
          'παλαιότερα κριτήρια (δεν συγκρίνονται με τα πράσινα), γκρι = χωρίς βαθμό. Πατώντας ένα χρώμα, η λίστα δείχνει μόνο αυτά. ' +
          'Το κουμπί «Re-score … with the current criteria» ξαναβαθμολογεί μόνο τα πορτοκαλί αυτής της περιόδου· κάθε post είναι ' +
          'μία πληρωμένη κλήση AI, και ο παλιός βαθμός μένει στο ιστορικό του post.',
      },
      'score-buttons': {
        title: 'Κουμπιά «Score 10» και «Score all» (Rating)',
        route: '/posts',
        explain:
          'Ίδια κουμπιά, με δύο διαφορές. Πριν βαθμολογήσουν, ελέγχουν αν άλλαξαν οι Ρυθμίσεις και, αν ναι, περνούν στα νέα ' +
          'κριτήρια· αυτή είναι η διόρθωση του προβλήματος. Και βαθμολογούν μόνο posts της περιόδου που κοιτάτε, όχι ό,τι ' +
          'περιμένει στην ουρά από άλλες ημερομηνίες.',
      },
      'mixed-warning': {
        title: 'Προειδοποίηση για ανάμεικτη κατάταξη (Rating)',
        route: '/posts',
        explain:
          'Εμφανίζεται μόνο όταν ταξινομείτε κατά βαθμό και η λίστα έχει βαθμούς από διαφορετικά κριτήρια. Ένα 80 με τα παλιά ' +
          'θέματα δεν σημαίνει το ίδιο με ένα 80 με τα νέα. «Rank the current criteria only» κρατά μόνο τους συγκρίσιμους.',
      },
      'earlier-badge': {
        title: 'Ένδειξη «earlier criteria» ανά post (Rating)',
        route: '/posts',
        explain:
          'Αυτό το post έχει βαθμό από παλαιότερα κριτήρια. Ο αριθμός είναι αχνός γιατί δεν συγκρίνεται με τους βαθμούς των ' +
          'τρεχόντων κριτηρίων. Ανοίξτε το post για να δείτε το ιστορικό του.',
      },
      'scored-with': {
        title: 'Γραμμή «Scored … with …» κάτω από τις μπάρες θεμάτων (Rating και πάνελ του post)',
        route: '/posts',
        added: '2026-12-21',
        explain:
          'Λέει από ποια βαθμολόγηση βγήκαν οι μπάρες από πάνω: πότε έγινε και αν ήταν με τα θέματα που ισχύουν τώρα στις Ρυθμίσεις. ' +
          'Πράσινο «with the current themes» = βαθμολογήθηκε με τα τρέχοντα θέματα. Πορτοκαλί «with earlier themes (now: …)» = ' +
          'οι μπάρες είναι τα παλαιότερα θέματα με τα οποία βαθμολογήθηκε, και στην παρένθεση φαίνονται τα θέματα που ισχύουν τώρα. ' +
          'Οι μπάρες αλλάζουν στα νέα θέματα μόνο όταν το post ξαναβαθμολογηθεί.',
      },
      'post-history': {
        title: 'Ιστορικό βαθμολογίας (πλαϊνό πάνελ του post)',
        route: '/posts',
        explain:
          'Κάθε βαθμός που πήρε ποτέ το post, με ημερομηνία και κριτήρια. Πράσινο = συγκρίσιμο με τα τρέχοντα κριτήρια, ' +
          'πορτοκαλί = όχι, και γιατί (π.χ. «different themes»). Το «details» δείχνει βαθμό ανά θέμα και την αιτιολογία του AI.',
      },
      'settings-descriptions': {
        title: 'Περιγραφή κάτω από κάθε θέμα (Settings)',
        route: '/objective',
        explain:
          'Ελεύθερο κείμενο, έως 2000 χαρακτήρες: τι μετράει για αυτό το θέμα, με δικά σας λόγια (λέξεις-κλειδιά, παραδείγματα, ' +
          'τι να αγνοηθεί). Το AI το διαβάζει μαζί με το θέμα όταν βαθμολογεί. Η αλλαγή μιας περιγραφής φτιάχνει νέα κριτήρια.',
      },
      'settings-criteria-box': {
        title: 'Πλαίσιο «Scoring criteria in use» (Settings)',
        route: '/objective',
        explain:
          'Λέει ποια κριτήρια ισχύουν και από πότε. Γίνεται κίτρινο μόλις οι αλλαγές σας (θέμα, περιγραφή ή domain) φτιάχνουν ' +
          'νέα κριτήρια, ώστε να το ξέρετε πριν πατήσετε Save. Το κατώφλι δεν μετράει: δεν αλλάζει τους βαθμούς, μόνο πού κόβεται η γραμμή.',
      },
      'settings-confirm': {
        title: 'Επιβεβαίωση πριν την αποθήκευση νέων κριτηρίων (Settings)',
        route: '/objective',
        explain:
          'Πριν αλλάξει οτιδήποτε, λέει πόσα posts θα φαίνονται «earlier criteria», πόσα παίρνουν πίσω βαθμό που είχαν ήδη με ' +
          'αυτά τα κριτήρια (χωρίς κόστος), και σας αφήνει να δώσετε προαιρετικά ένα όνομα. Τίποτα δεν ξαναβαθμολογείται μόνο του.',
      },
      'settings-history': {
        title: 'Ιστορικό κριτηρίων (Settings)',
        route: '/objective',
        explain:
          'Κάθε σύνολο θεμάτων που έχει χρησιμοποιήσει η βαθμολόγηση, με ημερομηνίες και πόσα posts έχουν βαθμό από αυτό τώρα. ' +
          '«Use these again» ξαναβάζει αυτά τα θέματα στις Ρυθμίσεις και επαναφέρει αμέσως τους βαθμούς τους, χωρίς κλήσεις AI. ' +
          '«Name» δίνει ένα όνομα αντί για τη λίστα θεμάτων.',
      },
      'rescore-tab': {
        title: 'Καρτέλα «Needs re-scoring» (Rating)',
        route: '/posts',
        added: '2026-12-21',
        explain:
          'Εδώ μαζεύονται τα posts που έχουν βαθμό από παλαιότερα κριτήρια. Δεν προχωρούν σε Topics και carousel μέχρι να ' +
          'ξαναβαθμολογηθούν με τα τρέχοντα: πατήστε «Re-score … with the current criteria» στη λωρίδα από πάνω. Όσα πάρουν ' +
          'βαθμό πάνω από το κατώφλι περνούν στο «Going forward».',
      },
      'next-step': {
        title: 'Γραμμή «Next:» — τα posts με παλαιότερα κριτήρια (πάνω σε κάθε οθόνη)',
        route: '/posts',
        added: '2026-12-21',
        explain:
          'Όταν η περίοδος έχει και posts με βαθμό από παλαιότερα κριτήρια, η γραμμή δείχνει κανονικά το επόμενο ' +
          'βήμα για όσα έχουν βαθμό με τα τρέχοντα κριτήρια, και προσθέτει ότι τα υπόλοιπα μένουν εκτός (ξαναβαθμολόγηση ' +
          'μόνο αν τα θέλεις μέσα). Προτείνει ξαναβαθμολόγηση ως κύριο βήμα μόνο όταν δεν μένει τίποτα άλλο να προχωρήσει.',
      },
      'panel-earlier': {
        title: '«Selection — waiting for a re-score» (πάνελ του post)',
        route: '/posts',
        added: '2026-12-21',
        explain:
          'Στο πλαϊνό πάνελ ενός post με βαθμό από παλαιότερα κριτήρια: λέει ότι το post περιμένει να ξαναβαθμολογηθεί πριν προχωρήσει.',
      },
      'topics-earlier': {
        title: 'Ειδοποίηση «… scored with earlier criteria» (Topics)',
        route: '/clusters',
        added: '2026-12-21',
        explain:
          'Λέει πόσα posts της περιόδου έμειναν έξω επειδή έχουν βαθμό από παλαιότερα κριτήρια. Δεν ανωνυμοποιούνται, δεν ' +
          'ομαδοποιούνται και δεν μπαίνουν σε carousel μέχρι να ξαναβαθμολογηθούν. Το κουμπί πάει στο Rating για να γίνει αυτό.',
      },
      'topics-grouping-earlier': {
        title: 'Ομαδοποίηση με παλαιότερα κριτήρια (Topics)',
        route: '/clusters',
        added: '2026-12-21',
        explain:
          'Αν η ομαδοποίηση που βλέπετε έγινε με άλλα κριτήρια από τα τρέχοντα, δεν μπορεί να γίνει carousel από αυτήν: ' +
          'το κουμπί «Create the carousel» δεν εμφανίζεται, και στη θέση του υπάρχει το «Run clustering» για νέα ομαδοποίηση. ' +
          'Τα carousels που έγιναν ήδη από αυτήν μένουν στο Review. Στη λίστα «Grouping» σημειώνονται με «earlier criteria».',
      },
      'settings-next': {
        title: 'Τα επόμενα βήματα μετά την αποθήκευση νέων κριτηρίων (Settings)',
        route: '/objective',
        added: '2026-12-21',
        explain:
          'Μόλις αποθηκεύσετε νέα κριτήρια (ή ξαναχρησιμοποιήσετε παλιά), εμφανίζονται τα τρία βήματα για το επόμενο carousel: ' +
          '1) Rating: ξαναβαθμολόγηση της περιόδου, 2) Topics: ανωνυμοποίηση και ομαδοποίηση, 3) Topics: δημιουργία carousel.',
      },
    },
    behaviour: [
      'Η αποθήκευση των Ρυθμίσεων αλλάζει αμέσως τα κριτήρια για τα νέα posts (πριν, έμεναν τα θέματα του Σεπτεμβρίου).',
      'Αν γυρίσετε σε θέματα που έχουν ξαναχρησιμοποιηθεί, κάθε post παίρνει πίσω τον βαθμό που είχε με αυτά, χωρίς νέα κλήση AI.',
      'Το «Advanced → Re-score all» στο Rating ξαναβαθμολογεί ό,τι έχει συλλεχθεί ποτέ· για μία περίοδο υπάρχει πλέον το Re-score της λωρίδας.',
      '21/12: Μόνο posts με βαθμό από τα τρέχοντα κριτήρια ανωνυμοποιούνται, ομαδοποιούνται και μπαίνουν σε carousel, και στις κλασικές οθόνες.',
      '21/12: Το Topics διαλέγει τα posts με τον τωρινό τους βαθμό, όχι με αυτόν που είχαν όταν ανωνυμοποιήθηκαν.',
      '21/12: Το «2. Scored» στη γραμμή βημάτων μετράει μόνο βαθμούς με τα τρέχοντα κριτήρια.',
      '21/12: Σε περίοδο με ανάμεικτα posts, προχωράς κανονικά μόνο με όσα έχουν τα τρέχοντα κριτήρια· η ξαναβαθμολόγηση των υπολοίπων είναι προαιρετική.',
      '21/12: Το «Queue unscored» φεύγει από το Advanced του Rating: το Score all βάζει πρώτο στην ουρά κάθε post χωρίς βαθμό. Το ίδιο λένε πλέον και οι εξηγήσεις των posts.',
    ],
  },
]

export function changeById(id: ChangeId): Change {
  const c = CHANGES.find((x) => x.id === id)
  if (!c) throw new Error(`unknown change ${id}`)
  return c
}

/** "17 Δεκ 2026" */
export function fmtChangeDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' })
}
