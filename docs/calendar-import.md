# Import from Google Calendar (issue #22)

A one-off import of the appointments already noted in Google Calendar. It does not synchronize, and nothing is
connected to the Google account.

## Steps

1. In Google Calendar on a computer: Settings, **Import and export**, **Export**. It downloads a `.zip`; extract
   the `.ics` file of the calendar that holds the appointments.
2. In InkDesk: **Ajustes**, **Importar citas**, and choose the file. It is read on the device.
3. Review the list, correct names, phones and descriptions, and tap **Importar**.

Delete the file afterwards: it holds personal data. Never add a real export to the repository.

## How an entry is read

**Not confirmed with real entries**: this format is assumed. Check it against a real export before the pilot.

| Field              | Read from                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------ |
| Client name        | The title, up to the phone or `,` `;` `:` `(` `/` `\|` or a spaced dash, without the tattoo words             |
| Phone              | Title, description or location. With two different numbers none is taken                   |
| Date and start time | The event start, shown in `Europe/Madrid`. The end is ignored                              |
| Tattoo description | The rest of the title and the description                                                  |

For example, `Lucía Ficticia 600 112 233` as title and `Tatuaje de golondrina en el antebrazo` as description. A file
with fictitious entries to try is in [examples/calendar.ics](examples/calendar.ics).

## Which events are tattoos

The title and the description decide, ignoring case and accents. Only whole words count, also in plural.

| The event says                        | In the preview                                      |
| ------------------------------------- | --------------------------------------------------- |
| `tattoo`, `tatto`, `tatu`, `tatuaje`  | Ticked, unless something else needs looking at      |
| `reservation`, even next to a tattoo  | Listed with the reason and not imported             |
| Neither                               | Listed unticked; tick it to import it               |

`reserva` leaves nothing out: it may be the deposit of a real appointment.

Checked on 2026-12-29 against one real export: its tattoo events that name it say `tattoo`, `tatuaje` or
`tatto`, and the reservations to leave out say `reservation`. That calendar also holds personal events, and some
appointments only name the person: those have to be ticked by hand. A word such as `repaso` stays in the client
name, to be corrected in the preview.

## What is saved

- Entries without a name, or with a phone that is not valid, are listed; they can be corrected in the preview.
- The phone is optional.
- Reservations and recurring, all-day and cancelled events are listed and not imported.
- An entry that starts when another one does, or whose phone belongs to a client with another name, is left
  unticked. A missing phone never counts as a shared one.
- The same phone and name is the same client.
- Entries of a client with the same description would share a tattoo, and so would one that matches a stored tattoo
  with appointments. The preview shows them together and asks what to save them as: **sessions of one tattoo** (the
  default), which becomes one of several sessions, or **separate tattoos**, a new one-session tattoo for each entry.
- Without a description each entry gets a blank one-session tattoo.
- An entry without a phone belongs to the client with the same name, ignoring case and accents, archived or not.
  The preview says which client it joins, or which entries of the file share a new one. **Two different people
  with the same name and no phone are merged**: type each one's phone in the preview to keep them apart.
- If several clients already have that name, or the file would create several, the entry is left unticked. Typing
  the phone picks one; ticking it creates one more client, shared by the ticked entries of that name.
- A stored client that has the entry's phone, or every word of its name (`Tattoo Ángel` and `Ángel Pérez
  Salas`), is offered in **Cliente**. The entry stays unticked until that client is chosen or it is ticked as a new
  one. Choosing applies to the entries of the file with the same name and phone, and takes the client as it is.
  No list is shown when the exact name, and phone if there is one, already leads to a client.
- Appointments are saved as pending and without price, past ones too.
- Importing the same file again adds nothing: each appointment's id comes from its event. Appointments deleted
  since are the exception, and come back.

If the connection is lost, the import stops; tapping **Importar** again continues it.
