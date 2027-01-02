# Changelog

Everything that has changed in Homebase, newest first. Each release lists what you'll notice when you use it; its number is the one shown under the view pad.

## 1.6.0 · 2027-01-02: Tags that stay on their floor; Upload in View; a tidier sidebar

### Changed

- **Room tags stay on their floor.** A tag is hidden while a floor or a solid ceiling is between it and you, so from above you see only the tags of the storey on top (and of rooms open to the sky, like a double-height living room or the balcony). Look in from the side and they all come back.
- **Upload is part of View.** Adding and stitching scans moved to a **Scans** card under View, so there's one tab fewer.
- **The sidebar reads in sections.** Cards sit a little further apart, and inside a card a fine line separates each section.
- **Landing treads are rounded** like the rest of the steps: the pie-slice steps and the square landing have the same softened edges now (solid stairs get a rounded tread on top).

### Fixed

- **Cards no longer slide under the tool rail.** A card near the left edge stops beside the rail (and beside the side panel when it's open).

### Removed

- **"New doors and windows start at"** in Settings. A door or window's own **Use as default size** still sets the size new ones start at.

## 1.5.0 · 2027-01-02: Plan zoom that stays on the plan; no elevation; sinks without taps

### Changed

- **Sinks come without a tap.** The kitchen sink, bathroom sink and countertop sink no longer have a tap drawn on them, so you can add your own. The Tap choice on their cards is gone, and so is "Bathroom sink, curved tap" (the same as the bathroom sink now). The bathtub keeps its wall spout and shower.

### Fixed

- **Pinch to zoom the plan.** On a trackpad, pinching zoomed the whole page (the nav and panel too) instead of the plan, after barely moving the plan. Now a pinch, or the scroll wheel, zooms only the plan, at a speed that gets somewhere.

### Removed

- **Elevation mode.** The View tab has Plan and 3D only. If you last left it on Elevation, it opens in 3D.

## 1.4.0 · 2027-01-02: A shared house that's only to look at

### Changed

- **Nothing in the shared house can be changed.** On the `?house` link, tapping a piece, door, window or the stairs shows a card with just its name and size: no padlock, ☆ or note button, and no turn, Edit, Delete or other controls. Dragging, the arrow keys, R, Delete and undo do nothing there, and neither do light changes.
- **Room tags start off in the shared house.** Visitors can still turn them on in the View panel.

## 1.3.0 · 2027-01-02: Zone names in 3D; the wishlist kept private

### Added

- **Zone names as room tags.** Named floor zones (a kitchen, a living room or a nook inside an open-plan room) get a name tag in 3D like a room does. A room's own tag gives way where it would sit inside one of its zones.

### Changed

- **The wishlist stays yours.** Publishing the house leaves out which pieces, lights and doors are on the wishlist, and the shared house (`?house`) shows them like everything else: solid, with no stars or sparkles. This also applies to a house published before this change.
- **Time of day on one line in the shared house.** The slider sits beside its heading, without a separate "Time" label.

## 1.2.0 · 2027-01-02: The version while it loads; a simpler shared view

### Added

- **The version on the loading screen.** Under the progress bar while the house is being drawn, so you can tell straight away that you're on the latest version without waiting for the house.

### Changed

- **A simpler shared house (the `?house` link).** It always shows the clean house in 3D, with see-through walls to start (quickest to draw, and every room shows at once). The Plan and Elevation modes, the Scans / Clean / Both choice and the "Hide scan" option are gone, and so are the sun direction and location settings: the View panel has just the cutaway, walls, ceilings, grid, room tags and the time of day.

## 1.1.0 · 2027-01-02: Stairs with a card, a lock and softer edges; notes from cards; doors on the wishlist; a shorter, steadier side panel

### Added

- **A card for stairs.** Tap a flight in 3D for a card like a piece of furniture's: its size and steps, turn and flip, Delete, and **Edit** for everything else (width, length, how high it climbs, shape, style, finish, railing and colours).
- **Lock stairs in place.** The padlock on the stairs' card (in 3D, in the Furniture tab and on the plan) keeps them where they are: they can't be dragged, nudged with the arrow keys, turned, resized or deleted with the Delete key. Their look can still change.
- **Sticky notes from a card.** Next to the ☆ on a piece's, a light's, a door's or the stairs' card, a note button sticks a note on that thing and opens it for writing; once it has one, the button is filled in and opens it again. A note on a piece or a light moves with it. The Projects tab says what each note is on.
- **Doors on the wishlist.** Doors, sliding doors and barn doors have a ☆ on their card too: the door turns see-through yellow with sparkles, like a wishlist piece, and is listed in Projects with Show and Got it.

### Changed

- **A shorter Furniture tab.** "Add from a product link" (with the API key) and "Your own 3D models" are folded away under their headings until you open them; each stays as you left it.
- **The side panel no longer slides sideways.** Swiping left over it did nothing useful and pushed long names out of view; now it only scrolls up and down. A name too long for its row is cut off, and slides along to show the rest while the pointer is over it (Projects lists, and the Furniture tab's Placed and Stairs lists).
- **Softer stairs.** Treads have rounded edges, their noses just over the step below, and the handrails are rounded: the wooden one has softened edges, the metal one is round.
- **Metal that follows the light.** Door handles, metal doors, rails, chrome, faucets, cabinet pulls and glass no longer shine by themselves in a dark room. Their reflection is turned down with the daylight, so at night they're as dark as the room, lit only by lamps.
- **Bars stand on a board.** On solid stairs, the bars of a Bars or Wood & bars railing now stand on a board up the side of the steps, in the stairs' own finish, every bar the same length, instead of each standing on the corner of a step. On open stairs they stand on the stringer.

## 1.0.0 · 2027-01-02: Your own models, kept privately; the version at a glance

### Added

- **Your model library, kept private.** With your GitHub token in this browser, the 3D models you upload go into a private repository of yours (`homebase-library`) instead of only this browser. Every browser with your token sees them in the Furniture catalogue and can add or remove them. Without the token nothing is read or shown. The Furniture tab says where your models are kept, can make the repository for you, and can move models kept only in one browser into it. A model comes down to a browser the first time it's needed, and stays there.
- **Publish without your models.** Share this house has a new checkbox, **Include my own 3D models that are in the house**. Untick it and the shared house shows a plain box the size of each instead, so your models stay private. Your library itself is never published.
- **The version, always in view.** Under the view pad, bottom right: the version number and the build. Tap it for what's changed, release by release, with the one you're on marked. Releases now have numbers: this is 1.0.0, and the earlier ones are numbered 0.1.0 to 0.9.0.
- **A wider or narrower side panel.** Drag the panel's right edge. The handle is invisible until the pointer is over it, when it glows white. The width is kept; double-click the edge to put it back.
- **Glass door frames can be wider.** A glass door's card has a Frame width (3 to 25 cm; it was a fixed 6 cm). From 10 cm the handle goes through the wood, not the glass.

### Fixed

- **Pieces stuck against an inside wall.** A piece poking through an inside wall couldn't be grabbed (the wall took the tap) and couldn't be moved (every move was refused while it didn't fit its room), by drag or by arrow keys. Now a tap on a piece just behind a wall grabs the piece, and a piece that pokes out can be moved anywhere that doesn't push it further out: back into its room, along the wall, or fully into the next room.

## 0.9.0 · 2027-01-01: Projects and notes, box shapes, new materials, track lights, winder stairs

### Fixed
- **Cards stay on screen**: a piece's, light's or door's card moves to the other side, or slides back in, rather than running off the edge of the view when you're zoomed in close. It keeps clear of the side panel too.
- **Shelves, pictures and other wall pieces go on the wall you tap**, see-through or not. With see-through walls, a tap went straight through the wall to the floor behind it, so a wall piece could only be put down by tapping a floor.
- **No more stray circles behind icons**: the highlighted icon in the side bar and the ⓘ on cards had a filled circle showing behind them (the app's general button look was leaking onto them). They're plain icons again.
- **Copy and paste works for lights too**: pick a light, then Cmd/Ctrl+C and Cmd/Ctrl+V, and a copy appears a step along from it, aimed the same way; paste again for another step along. Its card also has **Duplicate**.
- **Your own 3D models on the shared house** (`?house`): they load a few at a time, and one that fails to load (the site busy, the connection dropping, a phone short of memory with many big models at once) is tried again before it's left as a box.
- **Picking what's on a 3D model**: a tap on a pillow on a bed, a blanket on a sofa or anything else sitting on or in one of your own 3D models picks that piece, not the model under it (the model took every tap inside the box round it). A tap on the model where nothing is on it still picks the model.
- **A blanket on a 3D model no longer tears at the corners** or lets the sofa show through it: it rests on a smooth surface following the model, a little clear of its cushions.

### Changed
- **One Colour section per card**: a board or a covered piece shows its material's colours under **Colour**, and its frame (or cushions and trim) gets its own labelled row only when it has one. Before, a pegboard showed two sections both called Colour.
- **High-pile rugs look thick and woolly**: the pile is now rounded clumps of yarn instead of sharp spikes.
- **Wishlist pieces are now see-through yellow**, with sparkles twinkling on the piece itself (not round a box), and the little puffy star turning slowly over the middle of it. The Wishlist label is gone.
- **No more fine print in the panels and cards**: the how-to notes under each tab, setting and piece's card are tucked behind an **ⓘ** beside the heading of the panel or card they belong to (or beside a piece's name on its card in 3D). Hover it to read them, or tap it on a phone. What still shows is what you need to act on: what to tap next, progress, errors and results. On the shared house, the bar at the top is one short line (**View only**), with the rest behind its ⓘ, and it no longer covers the panel on a phone.
- **The app is called Homebase**: in the browser tab and when it's added to a home screen. The house at the top of the side bar is drawn as a logo, without a tile round it.
- **Throw blankets go on anything you could lay one on**, not only pieces called a sofa, chair, bench or bed: your own 3D models (whatever they're filed as), tables, chests, ottomans, cushions. On a 3D model the blanket settles on the model's real shape (its seat, back and arms), not on a box round it. On a table or other piece with no back, **Over the back or top** spreads it over the top, folded to fit so it hangs a little over each edge. Not on rugs, other throws or things on a wall.

### Added
- **Track lights take whatever you hang on them**: spots, concrete pendants, metal pendants and paper lanterns, mixed on one rail, as many as you like. Slide each along the rail; give pendants their cord length and aim each spot.
- **Corner stairs on pie-slice steps**: a corner stair can turn on three diagonal steps (winders) instead of a square landing (**Corner → Pie-slice steps** in the stair's options).
- **Room name tags can be turned off** (View tab, 3D: **Room name tags**).
- **Projects tab**: your **wishlist** (every piece and light marked ☆, with Show to go to it and Got it to take it off the list) and **sticky notes**. Tap **+ Add a note**, then tap any spot in 3D (a wall, the floor, a piece) to stick a note there; write on it, pick its colour, tick it done or take it down. Notes show in the Projects tab, or in every tab if you like. **They're private**: they're kept only in this browser on this device, apart from the plan, so publishing the house, saving a preset or exporting one never takes them along, and the shared link can't see them.
- **Shape the plain box**: cut either or both ends on a slant (from the top corner or the bottom one, as far in as you like) for a wedge, a ramp or a mitred end, and round its corners.
- **Cover any piece in a material**: **Covered in** on a piece's card puts plywood, shiplap, wallpaper (a picture you upload, tiled), stone, brick, tile, concrete, wood, pegboard or cork over it at the material's real size on every face. Cushions, glass, screens and chrome keep their own look.
- **New materials** for walls and pieces: **rough plywood** (oriented strand board), **shiplap** (horizontal or vertical, any colour, with its gap colour) and **stone** (fieldstone or cut blocks, with a mortar colour).
- **Arrow keys move the view** when nothing is picked: up, down, left and right slide it like the pad's arrows, held for longer, faster with Shift. With a piece, light or door picked they still move that.
- **Wishlist**: the **☆** on a piece's or a light's card marks it as something you've yet to buy. A wished-for piece is drawn see-through with a gold outline twinkling with sparkles, and a **Wishlist** tag floats over it with a small puffy star slowly turning. Tap the star again once you have it.
- **Locks for walls, doors and windows**: the padlock is now on door, window and wall cards too (in 3D, in the Walls tab and on the plan). A locked door or window can't be dragged or nudged along its wall; a locked wall keeps its length and its corners where they are; and a room with anything locked in it can't be moved. Their look and size can still change.
- **Books** (search "book"): a **coffee table book** lying flat, a **stack** (biggest at the bottom, a little askew) and a **row standing upright** for a shelf. **Add a dust jacket print** on its card puts a picture on the cover (the top book of a stack; on a row, the last book turns face out to show it). Change how many are in a stack or a row on the card.
- **Brick, pegboard and cork** as wall materials, beside concrete, tile, paper and wood: brick in running or stack bond with its mortar colour, pegboard with its holes spaced as you like, and pressed cork.
- **Boards for the wall**: a **cork bulletin board** with a wood frame, a **pegboard** and a **brick panel**. Each can be faced in any wall material (cork, pegboard, brick, tile, wood…), with a frame or none, for bulletin boards, pegboards and other wall installations.
- **Tablet, 12.9-inch**, on a stand or lying flat: its screen lights up and can show a picture or GIF like a monitor's.
- **Pixel art display**, 64 × 64 cm, with a 16 × 16 grid of LED pixels: it glows with a little pixel picture, or turns any picture you give it (**Show a GIF or picture**) into 16 × 16 glowing pixels.
- **Handheld game console**, in its TV dock or lying flat, with a controller down each side (in the piece's colour) and a screen that lights up.
- **Smart planter on an oak stand** (in Furniture and in Lighting; search "planter"): a compact planter with three pods growing basil, parsley and rosemary, on an oak base with two oak posts holding a slim black grow-light bar over them. Switched on, the bar's LED panel glows and shines warm white light down onto the herbs, lighting a soft pool round it; **Light** on its card switches it off. It starts out on. Put it beside the smart garden to compare the two.
- **Lock a piece or light in place**: the padlock before its name on its card. While it's locked it can't be dragged, nudged with the arrow keys, turned (R or the card's turn buttons), lifted, moved or deleted with the keyboard; a press on it moves the view instead. You can still change how it looks, and the padlock unlocks it.
- **View controls on the 3D view** (bottom right), which work wherever the walls and furniture leave no empty space to drag: arrows slide the view up, down, left and right; then turn it left or right, tilt it to look down more or across more, and zoom in and out. Hold a button to keep going.
- **Any 3D model can give light**: **Gives light** on its card picks what kind (bulb, spotlight, strip and so on). **Glows from** picks which of the model's parts glow and where the light comes from (its bulb, its LEDs, its shade), and **Light colour** tints it. A model with parts named as a bulb, LED or light, or made to glow, comes in lit with those parts picked.
- **Upload several 3D models at once**: pick as many .glb files as you like; each goes in the catalogue, and the last is ready to tap into the room.
- **Smart garden** (in Furniture and in Lighting; search "garden"): a white indoor garden with nine pods growing cherry tomatoes, basil and lettuce under an arch of grow lights. Switched on, its red and white LEDs glow along the underside of the arch and shine down onto the plants, with a soft pink glow round it; **Light** on its card switches it off. It starts out on.
- **Queen bed, made** (in Furniture; search "queen"): a 3D model of a queen bed with an acacia frame, a wooden headboard round a linen-upholstered cushion, a mattress with its fitted sheet, two pillows and a duvet. Its card changes each part on its own: the **Frame** and the **Headboard** each in any wood finish or painted any colour, and the **Upholstery**, **Fitted sheet**, **Pillows** and **Duvet** each in any colour, fabric (cotton, canvas, corduroy, knit, minky plush, organza) and pattern, the duvet's folds and creases kept. ∅ puts a part back as it comes.
- **Colour puck light** (in Lighting): a 10 cm frosted dome on a dark base, standing 3.5 cm out from what it's on. Tap a wall (it shines out of it), the ceiling or under a shelf (it shines down), or a desk or shelf top (it shines up); **Shines** on its card turns it to face another way. Its colour is white, any one colour, or **Fade**, slowly drifting round every colour (about once every half a minute), the glow on the walls changing with it. It starts out fading.
- **Throw blankets** (in Furniture; search "throw"): pick one, then tap a sofa, armchair, bench or bed, and the blanket falls onto it and settles into soft folds over its shape. Its card picks how it **Lies**: over the back, over an arm, folded on the seat, or tossed loosely in a corner (on a bed: across the foot, tossed, or folded on top), and on which **Side**. It has the same fabric choices as pillows (colour, weave such as chunky knit or minky plush, a pattern in a second colour, or your own picture), plain or **Fringe** ends, and any size. It stays on the piece it was put on: move or turn the sofa and the blanket goes with it.
- **Vents, heaters and air conditioners** (in Furniture; search "vent"), each with a Style picker on its card:
  - on the wall: a supply register with louvres, a return air grille, a linear slot, and a wall-mounted mini-split air conditioner (it goes up high);
  - on the floor: a floor register, a baseboard heater and a column radiator (tap a wall to stand it against it);
  - on the ceiling: square four-way, round and linear-slot diffusers, put flush on the ceiling over where you tap.
- **Aroma diffuser**: a small frosted cylinder on a white base with its light and mist buttons, glowing warm inside and misting from the top. Its card switches the mist and the light, and the light takes any colour.
- **Paper lantern, no cord** (a lamp in Lighting): the same rice-paper globe, sitting on the floor, a table or a shelf where you tap, lit from inside.
- **Neon sign** (in Lighting): pink "GIRLS GIRLS GIRLS" tubes on a clear panel, hung on a chain. Switched on, the tubes glow and throw a pink light on the wall and the room in front; switched off, they go dark.
- **Metal bench with frame**: a grey perforated steel bench under a tall open frame.
- **Lighting tab**: the Furniture panel's catalogue has three tabs, **Furniture**, **Lighting** and **IKEA**. Every lamp and light (and any piece that gives light) is on Lighting; Furniture holds the rest.
- **Picture light**: a black picture light for over a picture, throwing a wide beam down the wall. **Solar deck light**: a low glowing marker for a deck or path. Both switch on and off, and their own lenses glow only while they're on.
- **Milk crate**: a 3D model of a plastic crate, in any colour (**Colour** on its card) and any size.
- **LED matrix sign**: a 59.5 × 12 cm panel of 96 × 16 coloured lights for a wall or window. Type what it says; letters in rainbow colours or one colour of your choice, still or scrolling, and it switches on and off.
- **Folding crate**: a 3D model of a collapsible plastic crate (27 × 17 cm, 11 cm high), in any colour (**Colour** on its card) and any size.
- **Pick several walls in the plan**: in the plan editor, Shift-click corners or walls to pick more than one (Shift-click again to take one off). Two corners pick every wall between them, the short way round. With several walls picked, set their **Height** together, **Make one straight wall** (the corners between go, and their doors and windows move onto it), **Make them openings**, or delete the corners picked.

- **Door handles**: a door's card has **Handle**: the plain **Bar**, a **Lever** on a round rose, a round **Knob**, or a **Front door** set (a lever with a deadbolt above it, a keyhole on the outside and a thumb turn on the inside), in **Steel**, **Black** or **Brass**.
- **Stake spotlights and flood lights**: two new outdoor lights in **Furniture**, in any colour. A **Stake spotlight** is a black spot on a spike: tap the ground or a planter, and it's aimed up at the nearest wall. A **Flood light** is a flat panel in a U bracket: tap the ground to stand it, aimed at the nearest wall, or tap a wall to fix it there, shining out and down. **Aim** on its card tips the head.
- **AV receiver**: a black receiver on four feet, with a glowing display, a big volume knob and an input knob, a row of buttons and vents on top.
- **Outdoor bench with frame**: a grey steel bench in a tall frame, ladder rails up its sides to a bar across the top, perforated sheet for its back and sides, and a seat like a shelf.
- **Toilet paper holder**: a chrome bar on the wall with a roll on it, open at the end (no flap), its sheet hanging down the front.
- **Dishwasher, 24″ stainless**: a detailed 3D model of a built-in dishwasher in brushed stainless, with its control strip along the top of the door and its handle pocket, in the Furniture catalogue (it comes with the app, so it shows in a shared house too). Slide it in under a counter.
- **Cabinet rows, drawers and hinges**: a cabinet's fronts (kitchen counters, sinks, vanities, wall units, cabinets, consoles, TV units) can be laid out in rows, top to bottom, each a row of doors or of pull-out drawers with its own count across and share of the height (**+ Row above**, **+ Row below**). Drawers pull out with their box, and a shelf divides the rows inside. Each door can hang **Left**, **Right** or from the **Top** on its own, its handle moving to its free edge.
- **Countertops of their own**: kitchen counters, sinks and vanities have a **Countertop** setting on their card: the same as the rest, or its own colour or finish, so a stone top can sit on painted or wood doors. New stone finishes for it (and any piece): **Granite**, **Quartz** and **Concrete**, speckled rather than veined.
- **Wall oven, 30″ stainless**: a detailed 3D model of a built-in wall oven in brushed stainless, with its dials, clock, handle, window and racks, in the Furniture catalogue (it comes with the app, so it shows in a shared house too). Set **Off floor** to raise it into your cabinets.
- **Pictures of metal models**: catalogue pictures of uploaded 3D models now show metal as metal (they reflect a soft room), not black.
- **Shelves inside cabinets**: a cabinet's card has **Inside**: how many **Rows** (a shelf between each) and **Columns** (a divider between each), and, where two doors meet in the middle, **One space** behind them or **A divider** between them. Each is **Auto** to start (shelves about every 35 cm, a divider where doors meet but not between a pair). You see it with a door open or off.
- **The panel tucks away in 3D**: with a mouse, the open panel fades 3 seconds after the mouse leaves the sidebar, and slides away after 7 seconds to show more of the house. Point at the bar of tabs (or the faded panel) to bring it straight back. It stays put while you type in it or drag something in it. Turn it off in **Settings → Auto-hide the panel**.
- **Three more lights**: a **Glass table lamp** (milky glass: a tapered shade on a round base, glowing all over), an **Up & down wall light** (a 20 × 11 cm wooden block flat on the wall, washing it with light above and below) and a **Silicone night light** (a soft red glowing blob with little ears and a face; any colour). Each switches on and off on its card.
- **Robot vacuum with self-emptying dock** (43 × 66 × 46 cm): the tower with its dust bin and ribbed band, the round robot parked on the ramp under it.
- **Your own 3D models**: in Furniture, **Upload a .glb** of a piece of furniture. It's kept in this browser, added to the catalogue with a picture of it, at the size the file gives (models made in centimetres or millimetres are read as such), and ready to tap into a room. Placed, it moves, turns, stacks and resizes like any piece; if it lies the wrong way, **Stands** sets it upright. Publishing the house to share it sends your models along too, so the link shows them.
- **String lights**: pick **String lights** in Furniture and lights, tap each spot the string is fixed to (a wall, the ceiling, a railing or a hook), then **Done**. The cable droops between each pair of anchors, and bulbs hang evenly along the whole string. Choose **Clear globe** bulbs (a glowing filament inside clear glass) or **Small frosted** ones, how far apart they are, how much it sags (down to pulled tight), and a black or white cable. Drag an orange anchor to move it, set each anchor's height, remove one, or **Add anchors** to carry the string on. Turn it on or off from its card. A few soft lights spread along it light the room around it (one per bulb would be far too slow).
- **Cabinet doors open and come off**: wardrobes, sideboards, TV units, consoles, wall cabinets, kitchen counters and sink units: each door can be **Shut**, **Open** (swung out on its hinge, or lifted up if it's hung from the top) or **Off**, on the piece's options, and **Open doors** / **Shut doors** on its card does them all at once. With a door open or off, you see inside: the shelves, and a divider between each pair of doors. Doors you've taken off stay off.
- **IKEA cabinets with doors**: IKEA's own models have their doors built in, so a TV bench, sideboard or other cabinet from the IKEA catalogue can be switched to **Drawn, doors open**: drawn simply at the same size, about 60 cm a door, so its doors can open or come off like the rest (switch back to IKEA's model any time). Give it the colour and handles yours has (None for push-to-open).
- **Mechanical keyboard**: a 65% keyboard in a clear case, with yellow Esc and Enter keys, a knob, and a little screen. On, the light strips in its case glow and the screen lights up (it can show a picture or GIF).
- **Trackpad**: a thin wedge in silver; recolour it for space grey or black.
- **3D printer with filament box**: a printer with a tinted glass door onto its bed and print head, a light inside, a touch screen at the front and a window in its side, with a four-spool filament box under a clear dome on top (40 × 48 cm, 66 cm high; set the size if yours differs).
- **Share your house**: **Settings → Share this house → Publish this house** puts the house as it is now (plan, furniture, lights, looks and pictures; scans left out, and where it is on the map only if you tick it) where anyone with the link can see it: the app's address with `?house` at the end (**Copy link**). They can walk round it in 3D and see the plan and elevations, but only the View tab is there and nothing they change is saved, in their browser or yours. Publish again to update what the link shows (a minute or two later). It needs your GitHub token to have **Contents: Read and write** on the repository.
- **Classical guitar**: a nylon-string guitar with a cedar top on a rosewood body, its lower bout, waist and upper bout traced from a real one, a rosette round the sound hole, the bridge and saddle, an ebony fingerboard with 19 frets, six strings and a slotted headstock with ivory tuner buttons. **Classical guitar (on a stand)** stands on a folding tripod stand, a yoke behind its neck; **Classical guitar (wall hanger)** hangs by its neck from a padded yoke on an arm out of the wall. **Guitar** on its card switches between the two. Its colour is the top's.
- **Small rectangle tiles**: rectangle (subway) tiles now come as small as a **2 × 1″** mosaic (and 2 × 4″, 5 × 2.5 cm), for backsplashes, and any size down to 1 cm can be typed in.
- **Speakers swivel**: a wall speaker on its bracket turns side to side now, as well as tilting up and down, and so does a **Rear speaker** on its wall bracket: **Swivel** on its card turns it up to 45° either way, to aim it at where you sit. The bracket stays on the wall.
- **Candles**: a new light in **Furniture**. Tap a table, shelf or the floor. Pick a **Pillar** (its top burnt into a shallow well), a **Taper** in a brass holder, or a **Tea light** in its foil cup. The flame flickers and sways, with now and then a deeper dip, and its warm light flickers with it. **Flame** on its card lights it or puts it out.
- **Salt lamp**: a new light, a rough pink-orange lump of rock salt on a round wooden base, each one shaped its own way. It glows warm from inside when it's on; its card turns it **On** or **Off**.
- **Glowing humidifier**: **Humidifier with night light (cylinder)** in **Furniture**, a tall white cylinder with its buttons on the base, a frosted tank lit from inside, and mist rising from the hole in its cap. **Night light** on its card turns the light off or picks its colour (teal, blue, purple, pink and more, or any colour). The tank takes on the colour, lights the room around it, and tints the mist a little. **Mist** turns the mist on or off as before.
- **Home theatre speakers**: a **Rear speaker (wall mount)**, held just off the wall on a small bracket, 1.75 m up; a long, low **Centre speaker** on rubber feet, for under or over a TV; and a **Subwoofer (down-firing)**, a rounded cube on four feet, its driver in its underside facing the floor.
- **Glass cooktop (on a counter)**: a thin black glass hob that sits on a counter, with four burner rings and touch controls. **Burners** on its card (or on its card in 3D) makes them glow red.
- **Minky plush fabric, and plushies in any fabric**: the plushies are now soft minky (a short, dense pile with a velvety sheen at its edges), not shiny. Their card has **Plush fabric**: **Minky plush**, **Cotton**, **Canvas**, **Corduroy** or **Knit**, so a plushie can be a knitted or corduroy toy.
- **Galaxy projector over every surface**: its nebula now covers everything its beam reaches, not just one patch on the first surface. Tipped 45° towards a corner, it spreads over the ceiling and both walls there, unbroken across the corners; pointing straight up, it fills the ceiling and runs down the tops of the walls. It's evenly bright across most of the beam, with a soft edge.
- **Name lights, and light groups**: every lamp has a **Name** and a **Group** to type, in **Lighting** under the lamp list and on its card (Enter or tapping away saves it; Esc puts it back). Type a group (say "Kitchen ceiling") or pick one already in use; the lamp list is sorted into its groups, A–Z, with **No group** last, and the card shows a lamp's group. A name you typed stays when you change the lamp's kind; one the app gave it ("Pot light 3") follows the new kind as before.
- **Join walls**: where two rooms sit side by side (a living room and its balcony), each drew its own wall, back to back, a wall's thickness apart, so windows put on one room's wall didn't line up with the other's. **Walls** now says how many walls are doubled, with **Join them into one**, and a doubled wall's card has **Join into one wall**. The indoor room keeps the wall (else the taller wall, then the bigger room); the doors, windows and openings on the other side move into it where they were, so they line up and stack, and doors still open the same way. That side opens up, its floor running to the wall. Only the shared stretch is joined: a balcony wall running on past the room keeps the rest.
- **Wide armless desk chair (criss-cross)**: a wide cognac desk chair with no arms, for sitting cross-legged. Its seat and low curved back are padded in channels, on a chrome gas lift with a lever and a black four-leg X base on glides. It's in **Furniture** with the other desk chairs.
- **Roll, and upside down**: every piece's card has **Roll** under **Tilt**, turning it about the line from its front to its back, right round (−180° to 180°), with **↺ 90°**, **↻ 90°**, **Upside down** and **Upright**. It stays on the floor (or what it's set on), centred where it was. **Tilt** now goes as far as 90° each way, onto its front or its back. With **Turn**, a piece can face any way at all.
- **Plushies**: three plush toys in the furniture list: **Octopus plush (Tako)**, a red octopus with a cream belly, bead eyes, a little smile and eight stubby legs; **Starfish plush**, an apricot five-armed starfish with pale freckles; and **Flame plush**, a coral drop of flame with one curling tip and rosy cheeks. Set one on a bed, a sofa or a shelf, and switch between them with **Plush** on its card. Its colour can be changed like any piece's.
- **Rectangular tiles in a straight grid**: rectangular tiles can be laid **Offset** (like subway tiles or bricks, as before) or in a **Straight grid**, lined up both ways. On walls and ceilings the tile shape that was **Subway** is now **Rectangle**, with the layout choice under it. On floors it's under **Long** tiles.
- **Tile sizes**: tiles on walls, ceilings and floors have a row of common sizes to tap (rectangles as width × height, like **30 × 10** or **60 × 30** cm), and fields for the exact width and height (or length and width on floors). Upright rectangles work too: make the height more than the width.
- **Fabrics**: every textile can be **Cotton**, **Canvas**, **Corduroy**, **Knit** or **Organza**. A bed's duvet, pillows and headboard and a throw pillow's cover each have their own **fabric** choice next to their pattern. Sofas, armchairs, the desk chair and the rest of a bed's cloth have **Upholstery fabric**, and rails with clothes on them have **Clothes fabric** (towels stay terry). Canvas is a coarse heavy weave, corduroy has ribs running down it, knit has rows of chunky stitches, and organza is a fine sheer mesh: light, and what's behind it, show through.
- **Rail out from the wall**: wall rails (clothes, towels or plants) have **Out from wall**, 3–60 cm from the wall to the middle of the bar. The brackets lengthen to reach it, the rail's depth follows, and its back stays on the wall.
- **Galaxy projector**: a new lamp in the Lighting tab, a dark capsule tipped up in a U-shaped stand, a glowing lens in its top. Stand it on a floor, table or shelf (tapped on a wall, it stands on the floor in front of it), and it throws a drifting nebula onto the ceiling: clouds folding over each other with bright rippling edges, rainbow fringes and stars twinkling through. It fills much of the ceiling but stays inside the room, and its colours light the room faintly, shifting as the clouds drift. Its card has **Nebula** colours (**Aurora**, **Ocean**, **Nebula**, **Ember**, **Forest**, or pick each one), **Stars** on or off, **Flow** for how fast the clouds drift, and **Tilt** to aim it.
- **Rendering screen**: opening the app shows a house drawing itself, with what's being done (opening your plan, building walls, placing furniture, lighting), until your whole house is ready, then fades to it. The sample room that used to show first is gone.
- **Ceilings: see-through and in any material**: View has a **Ceilings** setting, **Solid** or **Translucent**, with a **Shows** slider (10–90%) for how much of the ceiling stays visible, so you can look down into the rooms from above with the ceilings in place. The Floors tab has a **Ceiling** section: **Paint** (the ceiling paint colour, as before), **Concrete**, **Wood** or **Tile**, each with its patterns, and a colour for the material (**Use paint** takes the ceiling paint colour, **Reset** the material's own).
- **Tilt**: every piece's card has a **Tilt** slider right under **Stands**, with **Back 5°**, **Forward 5°** and **Level**. Forward tips its top towards its front. On the floor it rocks on the bottom edge it tips onto; on a wall, the edge against the wall stays put.
- **Wood & bars railings**: a wooden handrail on black bars, every bar the same thickness and running all the way down, with no posts. Pick **Wood & bars** for a railing in the Walls tab or for stairs (where the bars stand on each tread). **Bar gap** sets the spacing.
- **Wall speakers on tilting brackets**: a bookshelf speaker on a wall bracket (a plate on the wall, an arm, a hinge under the speaker). Its **Tilt** tips it on the hinge, up to 30° forward (facing down into the room) or back. It starts 10° forward, 1.7 m up.
- **HVAC unit**: a heating or air-handler cabinet set into the wall, its frame round an access door, with the return grille's slats below it (**With grille**) or a door only (**Door only**).
- **Desk chair**: on five casters, with a gas lift, padded seat and back, and arms.
- **Concrete pendant**: a new lamp in the Lighting tab, a cast concrete shade (a narrow neck stepping out to a wider skirt) on a black cord.
- **Posters, die-cut stickers and traffic signs on the wall**: the furniture list has a **Poster** (a print with no frame: upload your own picture), a **Die-cut sticker**, and a **Yield sign**, **One way sign** and **Arrow sign**. Upload a picture to a sticker and it's cut round the shape in it, with a white edge, like a sticker printer cuts them: a PNG with a see-through background works best, and on a plain background the background is cut away. Its width is kept; its height follows the shape. A sign's **Sign** choice has **Yield**, **One way ←** and **→** (black, with a long white arrow), and the round blue **Ahead only ↑**, **Turn left ←**, **Turn right →** and **Keep right ↘**. Each is a metal blank cut to its shape, with two screw holes and a screw in each.
- **Outlets, light switches, routers and night lights**: wall outlets in **North American**, **British** (with their own switch) or **European** style, one to three side by side on a plate; light switches as a **Wide rocker**, **Toggle** or **Square** rocker, one to three on a plate; a **Wi-Fi router** with antennas, or a **Mesh Wi-Fi point**, their status lights on; and a **Plug-in night light**, low on the wall, its lens glowing and a faint light round it, with an **Off** / **On** switch. Outlets start 25 cm up, switches 1.15 m.
- **Plants hanging on a rail**: a wall rail set to hang **Plants** has a **Plants** choice: **Pothos** trailing down in long vines, **String of pearls** in bead strands, a feathery **Boston fern**, a **Spider plant** with striped arching leaves and babies dangling on runners, **Hoya** with waxy leaves and pink flower heads, or **Mixed**, one of each along the rail. Each hangs in a pot on strings. The new **Rail of hanging plants** in the furniture list comes with a mix.
- **Only the nearest wall see-through**: View → Walls has **Nearest**, between Solid and See-through. Only the wall nearest you turns see-through, with the rest of that side of the house on every floor, so you look into the room past it while the other walls stay solid. Turn the view and it follows: the wall that's now nearest goes see-through and the last one comes back. What stands or hangs against that wall fades with it. Looking round inside a room, every wall stays solid.
- **Open and shut sliding and barn doors**: a sliding glass door or barn door has an **Open** slider (0–100%) on its card, with an **Open** / **Shut** button, and in the Walls panel with **Shut**, **Half open** and **All the way**. A sliding door's panel in the outer track slides over the other (**Flip** swaps which one moves). A barn door's leaf slides along its rail, which now runs far enough to take it all the way open. Sliding doors start shut, barn doors half open, as before.
- **LIFX Luna**: a new lamp in the Lighting tab, drawn after the LIFX Luna smart lamp. It's a pill-shaped panel fixed flat to a wall, with a slim white rim around a frosted face, a glow on the wall around it and its cord hanging down to the floor. Tap a wall to put it there (tapped anywhere else, it goes on the nearest wall, 1.3 m up). It hangs **Upright** or **Across**. Its face **Shows** one **Colour** (white at any warmth, or any colour), a **Gradient** from top to bottom (three colours, with presets), **Cloud** (soft clouds of three colours drifting slowly over each other, starting from sky blues and pinks), or **Fire** (flames flickering up from glowing embers). Its light takes the face's colours, and in Fire mode it flickers. Its size is about 20 × 34 cm, to be adjusted with **Size**.
- **Floor zones**: mark out part of a room's floor without walls, such as a kitchen corner in tile within an open-plan room. Use **Add zone** on the plan, then tap where it goes (2 × 2 m to start). Drag its square corners to size it; it stays square to the walls. Hold its middle a moment, then drag to move it. Tap it to name it, see its area or delete it. In the Floors tab, tapping a zone (on the plan or in 3D) lays the chosen floor on just that zone, and **Clear its floor** gives it back the room's. A zone moves with its room.
- **Put in doors and windows in 3D**: the Walls tab has **Put in**. Pick a window, door, sliding or barn door, mirror, railing or opening, then tap a wall in the 3D view where it goes. Tap a door with a window picked, even through its open doorway, and the window goes above the door, as wide as it and in line with it.
- **TV on legs**: a TV standing on its own two legs, with no unit beneath it. It stands on the floor, or on a table, console or cabinet you tap. It comes in the same screen sizes as the other TVs.
- **LED pucks shine up or out of a wall**: an LED puck can now face **Down** (under a cabinet or shelf), **Up** (on a floor or shelf top) or **Out of a wall**. Pick under **Shines** in the Lighting tab, or tap a wall to fix it there. On a wall it lies flat against the face and throws its light, gradient included, across the room.
- **IKEA lamps light up**: IKEA's lamps now give light, shaped by what each one is. Pendants throw a wide pool down. Chandeliers light all round, with more falling downwards. Ceiling lamps wash the floor below. Table and floor lamps glow through their shade, with a pool at their foot. Uplighters throw a broad beam onto the ceiling, and work lamps a tight one onto the desk. Wall lamps glow on the wall with light falling below. Up/downlighters send one narrow beam up the wall and one down, a spotlight sends one angled beam, ceiling spots send a beam from each head, and light strips wash down from under a cabinet. Pick a lamp to see its beams drawn as faint cones. Switch it with **Light on/off** on its card, or **Light** under Edit. Lamps start switched on. If a product's name misleads, **Throws light as** changes its kind. Pendants, chandeliers, ceiling lamps and ceiling spots hang from the ceiling where you tap. A long pendant's shade hangs no more than 1 m below it, its cord running up into the ceiling. Wall lamps go on the wall you tap, and light strips go 1.4 m up, under a wall cabinet. The plain floor and table lamps in the catalogue light up too.
- **Photo printer**: an all-in-one with a scanner lid, a tilting touch screen, six ink tanks behind a window and a print sliding out onto its tray. The screen lights up with **Screen on**.
- **Espresso machine**: a squared-off head over a narrower body, with three buttons and their lights, a steam knob, the portafilter locked into the group head, a steam wand with a rubber grip, a pale blue pressure gauge, a display and a drip tray. Black to start, in any colour.
- **Filter coffee maker**: a long base with dark end caps and two switches, a column topped by a clear water tank, and an arm holding the filter cone over a glass jug of coffee on its hotplate. Pistachio green to start, in any colour.
- **Fridge and freezer behind cabinet doors**: an integrated fridge in a tall kitchen cabinet, the fridge behind the upper door and the freezer behind the lower one. The doors are flat cabinet fronts on a plinth like the cabinets beside it, so give it the same colour, finish and handles as your kitchen (**None** for push-to-open). Open either door with **Open fridge** / **Open freezer** on its card, or **Fridge door** / **Freezer door** under Edit: it swings out on its hinges to show the white inside, with glass shelves, a crisper, some food and bins on the door, or the freezer's drawers. **Hinges** puts them on the left or the right.
- **Doors hung from the top**: cabinets, wall cabinets, kitchen counters, sink units, vanities, consoles and TV units can have their doors hinged at the top (**Hinges: Top** under Edit), with each door's pull across its bottom edge.
- **Drag lamps**: in the Lighting tab, hold a lamp a moment, then drag it, as with furniture (a quick drag still turns the view). It slides at its height and stays in its room; a lamp on a wall (sconce, a sunset lamp fixed sideways, a light strip along a wall) slides along the walls and turns to face out of the one it's on. An aimed light's beam moves with it. Snaps to the grid when the grid is on.
- **Off floor** for lamps: type how high a lamp is (on its card and in the Lighting tab). A lamp that stands on something is measured from its base and moves whole, to stand it on a higher shelf; a hanging lamp is measured from its light and hangs on a longer or shorter cord. Kept under the ceiling. Pot and track lights, set into the ceiling, don't have it.
- **Gradient LED pucks**: an LED puck can shine **White**, a **Colour**, or a **Gradient**: the sunset lamp's three colours (with its presets and pickers) thrown as a soft circle onto what it shines at, the counter or shelf below it, or up from the floor.
- **Brushed steel** finish: satin steel with fine lengthwise streaks, next to Steel in the finishes.
- **Lay pieces down**: any piece (furniture or IKEA) can stand **Upright**, lie **On its side** (a tall bookcase laid long and low, its shelves turned into upright dividers) or lie **On its back** (front facing up). Pick it under **Stands** in Edit. Its footprint, selection box, height and what can stand on top all follow, and Width/Height/Depth stay as the piece is made.
- **IKEA catalogue**: the Furniture tab has a second catalogue, **IKEA**, with about 36,000 IKEA products. Search by name (BILLY, KIVIK), by what it is (bookcase, sofa) or by colour, or browse a category. Each product shows its photo and size, with a link to its IKEA page. Pick one and its 3D model downloads (usually a few hundred KB), then tap the floor or a wall to place it. It's drawn with IKEA's own model, colours and materials, at its real size, and moves, turns, resizes and saves like any piece. The list and every model you've used are kept in your browser, so placed IKEA pieces still show offline. The models and photos come from a public dataset on Hugging Face and aren't part of the app; they're IKEA's.
- **Sunset lamp**: a round projection lamp on a thin stand that throws a glowing circle of colour onto the wall (or ceiling) it faces, larger the further it throws, with its colour washing back into the room. Tap a floor or table to stand it: it shines up, tipped towards the nearest wall. Tap a wall to fix it sideways so it shines straight across the room. Its **Gradient** has three colours (**Centre**, **Middle**, **Edge**), each with its own picker, plus presets: Rainbow, Sunset, Sunset red, Golden, Ocean and Moon. **Tilt** tips the head from straight up (0°) to level (90°); turn it to aim it.
- **Mini fridge, glass door, stocked**: a black drinks fridge with a framed, tinted glass door and a bar handle. Inside are wire shelves of cans, with bottles on the floor below. LED strips across the top and down both sides light the inside, a little of the light spills out through the glass, and it starts switched on. Switch the light with **Light on/off** on its card, or **Light** under Edit.
- **Turn lamps**: any lamp can be turned to any angle. Use the **Turn** slider (1° steps) in its card or the Lighting tab, the ⟲ ⟳ buttons on its card, or R (Shift+R turns the other way), like furniture. A desk lamp swings its arm round, and an aimed light turns with its lamp.
- **See past what's against the walls**: with **See-through** walls, furniture standing against a wall or hanging on one (wardrobes, shelves, TVs, pictures) fades with the wall, so you can look into the room past it. So do lamps on or beside a wall. The piece or lamp you've picked stays solid, and faded ones can still be tapped.
- **Floating wall shelf**: a plain board on the wall, no brackets.
- **C-shaped wall shelf**: one bent steel sheet (black to start): a back screwed to the wall, a shelf along the bottom and a lip along the top. Any wall shelf can switch between **Brackets**, **Floating** and **C-shaped**.
- **Platform bed, upholstered headboard**: a mid-century bed with a thin wooden deck (rounded corners, wider than the mattress) on four splayed square legs, and a fabric headboard cushion held between two wooden arms that lean back. The wood takes the finish; the **Headboard** has its own colour, pattern or picture, like the duvet and pillows.
- **Acacia** wood finish: warm, reddish brown with dark grain.
- **Number of doors**: cabinets and wardrobes, wall cabinets, kitchen counters, kitchen and bathroom sink units, consoles and TV units can have as many doors across as you like (− and +; Auto goes back to what the width gives). Doors pair up with their handles where they meet. Dressers take **drawers across** and **rows of drawers**.
- **Projector**: a small round projector tipped up on a stand (frosted foot, orange pivot knob). Switch it on and it throws its picture onto the wall it faces, as wide as the distance allows (83 cm per metre), with a faint cone of light from the lens. Show a picture or a GIF on it like any screen. **Tilt** tips the lens up 0–45°; turn it to aim it. Set it on a table by tapping the table.
- **Countertop sink**: a boxy basin with straight sides and a flat rim, and a tall tap behind it (straight or curved). Tap a counter to stand it on top; elsewhere it stands at counter height.
- **Sculpted pillows**: throw pillows, lumbar pillows and bed pillows now use a real modelled pillow, plump with pinched, drawn-in corners and creases where the cover gathers. Patterns and pictures lie across its face as before.
- **Search furniture**: type in the box above the catalogue to find a piece by any word of its name (or its kind, so "rug" also finds the runner). Esc clears it.
- **Copy and paste**: pick a piece, press Cmd+C (Ctrl+C), then Cmd+V (Ctrl+V). Each paste lands 30 cm on from the last, inside the same room, and is picked so you can drag it straight away.
- **Option-drag to duplicate**: hold Option (Alt) and drag a piece, in 3D or on the plan, to pull a copy away and leave the original where it was.
- **Undo in 3D**: Cmd+Z (Ctrl+Z) now undoes in the 3D view as well as on the plan, and Shift+Cmd+Z (or Ctrl+Y) redoes. Undo remembers the last 30 changes; a whole drag counts as one.
- **Mirrors really reflect**: wall mirrors and mirrors from the catalogue show the room round them (furniture, walls, floor, lamps), a little darker than the room, as real mirror glass does.
- **Bathtub filler from the wall**: a plain spout and mixer dial come out of the wall behind the tub, with a shower arm and round showerhead above it.
- **Rugs in any shape**: rectangle, **round**, a **runner**, or **From picture**: upload a picture and the rug takes the outline of what's in it (a see-through or plain background is left out). Any rug can have a picture woven through it.
- **Rug pile**: flat, low pile, or **high pile**. A deep shag is drawn as real tufts of yarn, so a picture on it looks like a shaggy rug. New **Shag rug** in the catalogue.
- **Teak bath mat**: slats across two end rails, with gaps to drain, on little feet. A **Teak** finish joins the other woods.
- **Breaker box** on the wall, shut or open on its rows of breakers.
- **Glass panel**: clear or frosted, in a slim frame or frameless with clamps, with a pull handle if you like. A **Glass bath screen** sits at bath height, ready to stand on a tub.
- **Desk lamp** in the Lighting tab: a heavy base and an angled arm, the shade lighting the desk below.
- **Fabric you can see**: upholstery, duvets and pillows show a fine weave; throw pillows and bed pillows are puffed unevenly, dip in the middle, crease into pinched corners and have a piped seam; clothes on rails hang in soft folds with creases, side seams and a hem; towels have folds, terry loops and woven bands.
- **Plants grow fuller and less even**: more leaves, each a little off, bigger or smaller and turned its own way, and every placed plant grows differently.
- **Stairs stay inside rooms**: a tap outside every room adds no stairs (you're told to place them inside a room), a tap near a wall moves the flight in until all of it fits, and dragging or nudging stairs stops at the wall. A turn or size change that wouldn't fit is ignored.
- **Stair rail colour**: railings and handrails now always stand out from the treads (light metal on black or dark treads, dark metal otherwise), and each flight has its own **Rail colour**.
- **Screen sizes at a tap**: TVs 32″ to 85″, monitors 22″ to 32″ plus 34″ wide and 49″ super-wide, laptops 13″ to 16″. The piece takes that size (a TV unit keeps its stand and gets the bigger or smaller TV; **Fit stand** goes back).
- **Bedding**: beds have a duvet (its top turned back) and pillows, each with its own colour, a pattern (stripes, check, dots, grid, waves or floral, in a second colour) or a picture you upload, so they can match or not.
- **Throw pillows** and a **lumbar pillow**, in any colour or pattern or with your own picture printed on the front; set them on a sofa, bed or chair.
- **Standing desk, oak top**: on a standing desk the finish now goes on the top only, and the colour is the frame's (legs, feet and crossbar).
- **Wall surfaces**: face walls with **concrete** (smooth or board-formed), **tile** (square, subway, hexagon, herringbone or fish scale, with tile width, colour and grout), **wallpaper** (upload a picture; it repeats across the wall at the width you set) or **wood** (vertical, horizontal or slats). One wall or the whole room, in the Walls tab.
- **Deck tile floors**: squares of four slats laid in a basketweave, each turned a quarter from its neighbours (Floors tab, Deck tiles).
- **Lamps as a picture grid** in the Lighting tab, like the furniture: pick one, then tap where it goes.
- **Lamps work like furniture**: tap a lamp in the view to pick it (it glows in a box), slide it with the arrow keys, Delete removes it, and a card beside it has Move, Edit (every setting) and Delete.
- **Lamp size**: make any lamp bigger or smaller (40–250%); it grows from where it's fixed.
- **Track lighting**: a ceiling rail of spots; set its length and how many spots.
- **Humidifier** with a mist that rises and fades; switch the mist on or off.
- **Wall rail** with a choice of what hangs on it: clothes on hangers, towels, plants in hanging pots, or nothing. Also a **towel rail**.
- **Open bin**: a plain round bin with no lid, in any colour or finish.
- **Handles**: cabinets, wardrobes, drawers, the kitchen units and anything else with doors can have knobs, pulls or no handles.
- **Taps**: a straight or a curved (gooseneck) tap on sinks, vanities and the bath, set lower than before.
- **Plants**: peperomia, fern, umbrella plant and hoya australis (trained round a hoop).
- **Frosted glass railings**, and a choice of how many panes a glass or frosted railing has (on walls and on stairs).
- **Everything on the card**: a piece's card in 3D opens (Edit) to its size, height off the floor, colour, finish and everything its kind offers (plant, pot, screen, seats, tap, handles, what hangs on a rail).
- **Furniture picker as a grid of pictures**: every piece shows a small 3D picture of itself, so you can see it before you place it.
- **Turn and pan in every tab**: drag the house to turn and tilt the view, drag off it to pan, in Furniture, Floors and Lighting too. A tap still does the tab's job.
- **Pick through see-through walls**: with see-through walls on, taps reach the furniture, stairs, doors and windows behind them (in Walls and Floors, taps still land on the walls).
- **Tap empty space to let go** of the picked piece, stairs, door or wall; its card fades out.
- **Screens**: a computer monitor, a wide monitor, a laptop and a wall-mounted TV join the TV. Turn a screen on (Furniture panel, or the piece's card) and it lights up and glows on what's around it. Upload a GIF to play on it, or a picture to show; **Plain screen** goes back to the default desktop.
- **Apple Studio Display (27-inch)** on its tilt-adjustable stand, at its real size (62.3 × 47.8 cm, stand 16.8 cm deep): silver back, black glass, a screen that lights up and plays a GIF like the others.
- **Dishwasher** in the kitchen pieces.
- **Seats on sofas**: pick 1 to 4 seat cushions; a sofa keeps that many however long you make it (a 2-seat sofa stretched out stays two cushions wide).
- **Put a piece on top of another**: with a piece picked from the list, tap a desk, table or cabinet to set it on top (a monitor on a desk, a lamp on a sideboard).

### Changed
- **The plan editor is for walls and rooms**: furniture no longer shows in the plan or gets in the way of its walls; it's placed and moved in 3D. Picking a room (tap its middle) now lights up the whole room: its floor, every wall and corner.
- **Only what's against the wall you look through fades**: with Walls on **See-through**, a piece or light fades only when it's against a wall that faces you, between you and the room. A kitchen counter against the far wall, seen from the front, stays solid. And in a corner, a piece goes with the wall it touches, not the one beside it: before, anything within about 8 cm of a see-through wall faded with it, even standing against a different one.
- **Scrolling a piece's card scrolls the card**: with the mouse over a furniture, lamp, door or stairs card, the wheel scrolls its settings and no longer zooms the view.
- **Opening a big house holds up the page less**: while the opening screen is up, the browser builds the house's shaders all at once, side by side, instead of one at a time as it first draws (each one froze the page). Browsers that can't do this (few now) are no slower than before.
- **No freeze when the shadows move to another lamp**: the two shadows are split between bulbs and spotlights by which lamps ask for them, not by where you're looking, so moving round the house swaps which lamps cast them without having every shader built again. The lamps casting them always shine.
- **A full house opens and moves much faster.** With your published house (93 pieces, 17 lamps, three of your own models), the first picture comes about twice as soon, and the page freezes for about half as long while it loads:
  - **Only the lights near what you're looking at shine**: the 10 bulbs and 6 spotlights nearest (and brightest) light the room. Lamps further off still glow, but they don't light up the surfaces around them. Before, every surface worked out every light in the house for every pixel.
  - **Fewer lights per lamp**: screens no longer add a light of their own (their picture still glows), a light strip adds one light (two if it's longer than 2.4 m) instead of four, and a string of bulbs adds at most three.
  - **Shadows from two lamps at a time**: the two nearest lamps set to cast shadows cast them, now including lights from the Lighting tab. Small parts (under 3 cm) don't cast shadows.
  - **Small round parts are drawn with fewer facets** (spheres, rods, rounded corners), where you can't see the difference. A wall rail of plants went from 142,000 triangles to 38,000.
  - **Big pictures on your own 3D models are shrunk** to 1024 pixels a side when they load. A 4096-pixel picture took 64 MB of graphics memory, and there's no visible difference at the size furniture is shown.
  - **Soft shapes (the octopus plush, the guitar) are worked out faster**: the guitar went from 7 s to under a second.
- **Rigged 3D models stand where they're placed**: an uploaded model with a skeleton inside (common in models from model sites) was drawn at the middle of the house at its raw size, apart from its box. Each placed copy now has its own skeleton, so it sits in its box, moves and turns with it, and shows in its catalogue picture.
- **Your own 3D models always pick**: a tap or press anywhere in an uploaded model's box picks it, whatever the file has inside (some models' own surfaces can't be tapped: rigged, inside out, or made of lines and points).
- **Deck tiles are a mosaic parquet**: each tile (its size as sold: 30, 40 or 50 cm, or any exact size) is now four squares of slats, two by two, each square turned a quarter from its neighbours, with a wider joint between tiles. A 40 cm tile shows four 20 cm squares.
- **See-through walls take only what's really against them**: with Walls on **Nearest** or **See-through**, furniture and lights fade with a wall only when they're within a quarter of an inch (6 mm) of it, measured from their edge. Anything further out stays solid. A piece's card says "against it" by the same measure. A light strip tapped onto a wall now sits flat on it (it stood 2–3 cm off).
- **Walls → Nearest is quicker**: the house's walls stay merged into a few pieces (the faded ones and the rest) instead of one piece per wall, so the view draws about a quarter as much while it's on, and lit rooms with shadows no longer slow it down. And looking past a corner of the house, it now fades the wall facing you, not the one running away from you.
- **Walls & paint** has moved from the Floors tab to the Walls tab. Picking a paint switches taps in 3D to painting; switch **A tap in 3D** back to **Picks** (or start putting in a door or window) to pick walls, doors and windows again. Under **Put on**, pick concrete, tile, wallpaper or wood (with its pattern, size and colour) instead of paint, then tap a wall (or the whole room's walls) or a ceiling to face it; paint tapped onto a faced wall takes the facing off.
- **House icon**: the top of the side rail shows the app's house icon (the same as the browser tab's) instead of "RP".
- **New name and address**: the project is now **homebase**, at https://ota-q.github.io/homebase/. Your saved houses and keys stay, since they live on the same site. If you added the app to a home screen, add it again from the new address. Dev notes are filed in the renamed repository.
- **Lighting is part of Furniture**: lights are in the same list as furniture now, in among the pieces by name (search "lamp" or "light" to see just them). Tap one, then tap where it goes; hold a placed light a moment, then drag to move it, just like a piece. Lights are saved with the house (and with presets), and **Ctrl+Z** undoes them along with the furniture. The **Lights in this home** list and **Saved looks** are at the bottom of the Furniture card. **Time of day**, the sun and your location are under **Sun and time** in **View** (3D).
- **Tako is round**: one round ball of an octopus now, no neck, with eight little nub legs peeping out round its bottom.
- **Plushies sewn in one piece**: each plushie is one soft shape now, its parts swelling into each other with no seams. **Tako**'s legs are plump nubs. The starfish and fire plushies are new designs of our own: the **Starfish plush** stands on two of its five arms, apricot with pale freckles, and the **Flame plush** is a single drop of flame curling over at its tip, peach towards the top. Ones already placed change to the new designs.
- **Faster with lots of furniture**: each piece's plain parts are drawn together (a plant's hundreds of leaves in a few draws instead of hundreds), so a house full of furniture draws about ten times faster. Moving or turning a piece no longer rebuilds it, and changing one piece no longer redraws all the others. Lamps placed as furniture cast shadows three at a time, the three nearest your view (each one cost a whole extra drawing of the house, six for a bulb); the rest still light the room. On a high-resolution screen the 3D view drops to normal resolution when it can't keep up, and goes back when it can.
- **Finer arrow keys**: an arrow key moves a picked piece, lamp, stair or wall item 5 mm (¼ in) a press, not 1 cm. Shift moves ten times that; Alt (Option) moves 1 mm (¹⁄₁₆ in).
- **Hold to move**: a piece, a room on the plan, or stairs only move once you've pressed and held them still for half a second (the cursor changes to a closed hand, and a phone gives a little buzz). A quick drag that starts on them moves the view instead, as on empty floor, so you no longer shove furniture when you meant to turn or pan. A quick tap still picks.
- **Lists are A–Z**: the furniture catalogue, lamp kinds, placed pieces and lamps, plants, patterns and wall items are in alphabetical order (stairs stay first in the catalogue).
- **Tighter boxes round pieces**: a piece's box now hugs its real shape, so a plant's pot (not the square its widest leaves span) decides how close it can stand to a wall, and the glow box round a picked piece fits it. This goes for every piece.
- The bathtub no longer has a deck faucet option.
- **Curvier bathroom and laundry**: a rounded tub with a deck and a curved basin inside; a rounded toilet with a shaped bowl, seat and lid; basins sunk into the counter or set on it as bowls; washer and dryer with a rounded body, chrome door ring and domed glass.
- **TV on two feet** near its ends, splayed like a real TV's legs, instead of a centre stand.
- **Paper lanterns** show their paper's fibres, the wire ribs and the seams between sheets.
- **Screens glare far less** (about 5% of the reflection and spill they had).
- **Corner stairs** no longer get a short rail on the outer side of the second flight.
- **More detailed plants**: pots with a foot and a rolled lip; a leafy mound for the bush; leaves on stalks and a side branch on the fiddle-leaf fig; split leaves on long stalks for the monstera; a clump of blades for the snake plant; ribs on the cactus; forked branches under the olive's canopy; a ringed trunk and fronds with leaflets on the palm; hanging vines of small leaves on the pothos; and a layered rosette for the succulent.
- **Dev mode only with `?dev`** in the address. It no longer stays on after a visit with `?dev`; notes are kept either way.

### Fixed
- **Upstairs walls hidden by walls from the floor below**: a wall downstairs taller than the floor above, under a room up there, poked up into it in front of that room's own wall, or stood in its place, so the upstairs wall's tile or paint didn't show. In the master bath, the small room below's walls hid the back wall's tile behind the vanity and by the tub. By the bed, the living room's tall wall hid the black paint. Those walls now stop at the upstairs floor. A double-height room's tall wall beside an upstairs room still stands, and above the upstairs floor its face shows that room's finish.
- **A window over a door couldn't be moved or have its sill changed**: a window over a door was always kept as the door's transom (as wide as the door, in line with it, resting on it), whatever you set. Now a window you move or resize is your own: change its width and it can be dragged off to the side of the door, its sill and height set as you like. One you haven't touched still follows its door.
- **A window put onto a door that already has one over it** no longer lands inside that one, where it couldn't be grabbed. And pressing on the window you've picked grabs that one, even where two share a spot.
- **Moving doors and windows in 3D**: a picked door, window or mirror now drags with the pointer (one not picked drags after a moment's hold, like furniture). Doors slide along the wall; windows and mirrors move up and down it too. Its card has **Width**, **Height** and **Sill** fields, where the sill used to be shown but not editable.
- **A dragged window isn't pulled onto a door or another window**: where it would overlap one (and be put on top of it, or made the door's transom), it waits at the last free spot and hops past once you're clear. A window put in over a door can be dragged off it. Also in the plan.
- **LED matrix sign**: the sign's lights could stay dark though it was switched on; each text is now drawn before it's first shown, and scrolling runs with the 3D view. Its catalogue picture shows it lit.
- **Joining a balcony's windows into the room's wall**: where a balcony meets a room and its side of the wall was opened up but kept its own windows, those windows stood a wall's thickness off the room's, so the two never lined up. **Walls** now offers to join it like any doubled wall (**Join into one wall**, or **Join them into one** at the top): the balcony's windows move into the room's wall where they are, in line with its own.
- **Walls two rooms share**: each room now sees its own paint or tile on a wall it shares with the room next door. Before, the other room's side of the wall could show in front of yours, so tile or paint you'd put on it could look white (or another room's colour).
- **String lights**: every bulb on a string now glows, each with its own soft halo, and the lights that light the room sit on bulbs instead of between them.
- **Candles**: a candle's selection box now covers the whole candle, from its base to its flame, not just the flame.
- **Galaxy projector hidden on walls**: its nebula didn't use the view's depth buffer the way everything else does, so on a wall (or anything seen at a slant) it could be hidden behind the surface it was on.
- **IKEA pieces lit like the rest of the room**: they no longer glow bright white at night or look flat by day. Each was lit evenly from every side by a bright made-up studio, whatever the time; now metal parts reflect a room that dims at night, and wood, cloth and plastic are lit by the sun and your lamps, with their own shading in the folds and corners.
- **Windows put in on a window** no longer land in the same spot as it, flickering in and out of each other and only one of them pickable. The new one stands on top of the one you tapped, in line with it and as wide, sharing its frame with no sill or trim between them (or under it, when there's no room above). Windows already saved in the same spot are drawn this way too.
- **Picking stacked windows in 3D**: a tap picks the window you tapped (top or bottom, or a window over a door rather than the door under it), and the glow and card show where it really is.
- **IKEA lamps hang the right way up, with their light inside them**: IKEA's models of pendants, chandeliers, ceiling lamps, ceiling spots and ceiling fans are stored with the plate that goes on the ceiling at the bottom, so they hung upside down: the shade up against the ceiling, the ceiling plate dangling below with the light in it. They're now turned over. A few wall lamps (RORKULT, VARMBLIXT, UPPLYST, KABOMBA and others) were stored lying on their back and stood out from the wall flat; they now stand against it (place them again to get them upright; ones already placed stay as they were). Each light now finds its place in the lamp itself: in the middle of its shade, head or bowl (a reading lamp's head out on its arm, an arc lamp's shade, an uplighter's bowl), in each head of a lamp with several spots, and in each shade of a pendant with two or three lamps; a chandelier with many arms lights from its middle. The bulb itself is no longer drawn on IKEA lamps; their own shades show where the light is.
- IKEA products that only mention light are no longer placed as lamps: a duvet called "light warm", mirrors and cabinets with built-in lighting, a worktop.
- **Tap a lamp to pick it again**: in the Lighting tab, with see-through walls, tapping a lamp did nothing once it had been let go (the faded wall in front took the tap). Now any part of a lamp picks it, wherever the walls are.
- **Undo in the Lighting tab**: Cmd+Z (Ctrl+Z) in the Lighting tab now undoes lamp changes (adding, moving, turning, resizing, colours, removing, applying a look), and Shift+Cmd+Z (or Ctrl+Y) redoes. Before, it undid furniture you couldn't see. A whole drag, or a slider swept in one go, is one step; it remembers the last 30.
- With its card open, a lamp or piece can be pressed again: an invisible box the card left over it used to catch the press.
- **Steel no longer turns black**: a piece switched to Steel (or any metal) could show black shelves and tops until the page was reloaded. The reflection the metal shows was sometimes made for the catalogue thumbnails and was empty in the 3D view; each view now gets its own.
- **Picking furniture on the plan no longer crashes the app**: with the plan view showing, choosing a piece to place in the Furniture tab made the page go blank (since the IKEA catalogue was added).
- **GIFs play in every browser**, on projectors and screens alike. Browsers without a built-in GIF frame decoder (Safari, Firefox) used to show only the first frame; the GIF is now decoded in the app there.
- **Umbrella plants** always fit with their middle 25 cm from a wall. Each plant grows its leaves a little differently, and about 1 in 20 used to spread too wide to go that close.
- **Bathtub fittings** are on the wall at the tub's short end (the drain end), centred across it: the spout over the end of the bath, the mixer above it, and the shower arm reaching in from the same wall. They used to come out of the long back wall.
- **Bed pillows** lean back against the headboard, with the front edge resting on the mattress. They used to tip the other way, front edge up and back edge tucked down. This applies to every bed.
- **Steel and brass finishes** no longer turn furniture almost black. They now shine like metal, picking up the room around them. Metal door frames, rails and black stair steel catch the same light.
- **Desk lamps** now shine out of their shade onto the desk in front of them. The light used to come from a metre above the lamp and lit the wall behind it. The shade also tips forward, away from its base, and the light follows the tilt. **Pot lights, ceiling pucks and track spots** were a metre too high in the same way and now shine from where they're drawn.
- Corner stairs with fewer than 3 steps below the landing no longer get a railing on either side of that short flight.
- A window over a door is now the door's transom: as wide as the door and in line with it, inside the door's frame and trim, instead of set back in the wall. It follows the door when the door is moved or resized, and its trim stays below the ceiling.
- Walls, floors and ceilings no longer flicker while you turn, pan or zoom where two rooms share a wall or meet at a corner.
- An uploaded picture now always shows in its frame (and a frameless canvas wraps the picture round its edges); a picked picture keeps its own colours.

## 0.8.0 · 2026-12-20: Walls tab, doors in 3D, mirrors, pictures, kitchen, units

### Added
- **Walls tab** (under View): tap a wall, door, window or opening in 3D and change it right there. For a wall: length, height, paint for that side, and a new window, door, sliding or barn door, opening, mirror or railing where you tapped. For a door or window: its kind, size, place, panes, swing and colour. Every door and window is also listed, to pick ones that are hard to tap.
- **Doors you can pick in 3D**, like furniture: tap one (in View or Furniture too) and it glows, with a card to open or shut it, flip it or delete it. Arrow keys slide it along the wall.
- **Doors open to any angle** (shut to 110°) and can be **painted, wood, glass or metal**, in any colour.
- **Selection card**: a picked piece glows, and a card beside it gives its name, size, height off the floor and distance to the nearest wall.
- **Arrow keys move the picked piece** (or stairs) across the floor, as the view faces: 1 cm (or an inch) a press, ten with Shift.
- **Units**: metres, centimetres, inches, or feet and inches (Settings → Units), everywhere sizes show. Number boxes step with the arrow keys and scrub when you drag their label; type any unit you like.
- **Mirrors**: rectangular, rounded or round, framed (any width, colour and finish) or frameless, on the wall or standing on the floor.
- **Picture frames and paintings**: upload your own picture for one; its frame can be any colour, width and finish (wood, metal, brass…), or none, like a canvas.
- **Kitchen**: stove with oven, wall oven, microwave, rice cooker and trash bin.
- **Dressers and chests of drawers** with drawers and knobs; the **clothes rail** comes with clothes or empty.
- **Dev notes go straight to GitHub**: save a token once and each note is filed as an issue when you save it.
- Dragging outside the house pans the view, with a hand cursor.

### Fixed
- Windows stacked one above another, or on a wall shared with the next room or the floor above, were hidden behind that wall with solid walls on.
- The grid now lies on the ground floor.
- Furniture can't be placed outside a room, or dragged through a wall.
- Stairs left from an earlier version could not be picked to delete. Every flight is now listed under Furniture → Stairs, with Delete, and taps in any tab pick stairs and pieces.
- **Dev mode** (Settings → Developer, or add `?dev` to the address): press **Tag**, tap any spot in the app (a button, a panel, a place in 3D or on the plan) and write what should change there. Notes show as numbered pins and in a list, where you can edit them, mark them done, send them to GitHub as an issue, copy them to paste into a chat, or download them. Each note records the spot, what the app was showing and which version it was.

## 0.7.0 · 2026-12-14: Views, elevations, stairs as objects, finishes, plants, panes and paint

### Added
- **View tab with three modes**: **Plan** (the floor plan from above, where you edit it), **Elevation** and **3D**. Plan and Elevation sit beside the open panel, so the tabs stay in reach.
- **Elevations**: look at any side of the whole home from outside, or at one wall of a room from inside with its furniture in front of it. Heights are to scale, with floor heights and the overall width marked.
- **Drag rooms on the plan**: press a room's middle and drag to move it, with its doors, windows, stairs and furniture. Furniture shows on the plan too, and can be dragged, turned and deleted there.
- **Floor direction**: planks and tiles can run horizontally, vertically, on the diagonal, or at any angle.
- **Tile shapes**: square, long rectangles (laid in a running bond, horizontal or vertical), hexagons and penny rounds, each in three sizes.
- **New furniture**: toilet, bathtub, kitchen sink, bathroom sink, standing desk, wall shelf, wall shelves, wall cabinet with doors, fridge, record player with vinyl storage, low console, clothes rail, washing machine and dryer.
- **Wall-mounted pieces**: wall shelves and cabinets start off the floor. Tap a wall to hang one where you tapped. Any piece has a "Height off the floor" setting.
- Pieces placed by tapping a wall now back onto it, facing the room.
- With Floors or Furniture open, taps on the plan lay floors and place pieces there too.
- **Stairs in the Furniture tab**: straight stairs, or stairs with a corner landing turning left or right. Tap to place them (in 3D or on the plan), then drag them, turn them 90°, flip them or delete them from the chip over them, like furniture. Their size, shape and look are in the Furniture panel while they're selected.
- **Corner landings**: any stairs can turn 90° left or right at a square landing partway up. Choose how many steps come before the landing. Railings and walls follow both flights.
- **Bar railings**: stairs (and railings on balconies and mezzanines) can have upright bars, with a slider for the gap between them, from 5 to 25 cm.
- **Window panes across and down**: set any number of panes across and down (up to 12 each), for tall windows divided vertically.
- **Paint one wall at a time**: in Floors → Walls & paint, choose whether a tap paints just that wall or the whole room. Each side of a wall is its room's own.
- **Paint furniture by tapping it** in 3D with the Floors tab's paint.
- **Finishes for furniture**: ebony, walnut, oak, maple, birch, glass, marble, steel and brass, for frames, legs, tops and doors. Cushions and upholstery keep their colour. Saved pieces keep their finish.
- **More plants**: fiddle-leaf fig, monstera, snake plant, cactus, olive tree, palm, trailing pothos and succulent, as well as the leafy bush. Any plant can change kind, and its pot has its own colour.

### Changed
- The rail is now **Upload, View, Floors, Furniture, Lighting, Settings**.
- **Settings** holds house or condo, making the plan from the scans (or starting blank), downloading it, the sizes new doors and windows start at, and the saved houses (presets).
- The **Label** tool and its menu are gone. Tag doors, windows, stairs, mezzanines and balconies on the plan (View → Plan).
- The **Paint** tab is gone. Its settings moved to where they belong: wall, ceiling, trim, door and railing paint are under **Floors → Walls & paint**; furniture colours are in **Furniture**; a single door or window frame, or a flight of stairs, has its colour on the plan.
- The furniture catalogue is a single scrolling list.
- The bed's headboard is lower.
- Sofas, armchairs and sectionals have rounded, separate seat and back cushions on short legs; mattresses and pillows are rounded too.
- In 3D, press anywhere on a piece of furniture (in View or Furniture) to drag it. Before, View only grabbed it near the middle.

### Fixed
- Wood and tile floors were laid at a slant (often 45°) instead of along the walls.
- Dragging furniture with View could turn the camera instead, so the piece didn't move.
- An upper floor's wood, tile or carpet showed on the ceiling below it (and under mezzanines). A floor's finish is now only its top layer, about 13 mm (half an inch); underneath, the slab shows the ceiling paint.
- A window could overlap a door. A window on a door now goes above it, like a transom, as wide as the door. Plans that already had one overlapping are drawn the same way.

## 0.6.0 · 2026-12-14: Paint, lamps, mezzanines, doors and windows

### Added
- **Paint & style tool** (Paint, in the left rail): pick a paint colour, then tap a wall to paint that room, tap a door or window frame, the stairs, the trim or a piece of furniture. You can also set colours for the whole home: walls, ceilings, trim and skirting, window and door frames, doors, and railings. Each room and each piece of furniture can be repainted from a list.
- **More lamps**: table lamp, floor lamp, hanging pendant, paper lantern, light strip, LED puck, wall sconce and recessed pot light, as well as the bare bulb. Each kind sits where it belongs: pot lights in the ceiling, pendants hang from it, sconces go on the wall, strips run along a wall or under a cabinet.
- **Coloured lights**: any lamp can be white at a colour temperature, or a colour (presets or any colour).
- **Mezzanine**: mark an upper-floor room as a mezzanine (Label menu or plan editor), or tap a floor and choose "Add a mezzanine above". Edges with nothing below them become railings; edges over a wall stay walls.
- **Doors and windows can be flipped**: a door can be hinged on the other side and can swing into the room or out of it. A barn door can slide the other way or hang on the other face of the wall. Sliding doors can swap which panel moves. Doors are drawn slightly open so the swing shows, and the plan shows the swing arc.
- **Window panes**: one pane, two, three, a grid, or a transom.
- **Railing styles**: glass or bars.
- **Stacked openings**: a door and a window can share the same stretch of wall, one above the other (for example a transom window over a door). Raise the window's sill to sit it above the door.
- **See-through walls**: in Move you can switch walls between Solid and See-through. See-through walls still shade the light.
- **Baseline grid**: turn on a 0.5 m grid in the 3D view and the plan editor. It is lined up with the plan's walls and starts at its corner. With the grid on, dragged furniture snaps to 10 cm.
- **Furniture turns all the way round**: a 0–359° slider and number field, measured from the main walls. Turns snap to 15°, 45° or 90° steps, or are free. There's also a "Square to walls" button. R turns the selected piece (Shift+R turns it the other way).
- **Drag furniture by its middle with Move**: press near the centre of a piece to drag it; pressing elsewhere still turns the view. A dragged piece stays inside its room and slides along the walls.
- **Delete things where you see them**: a small bar over the selected piece lets you turn or delete it, and the Delete key works too. Tap a floor with Label to delete a room.
- Changelog (this file).

### Changed
- Walls have more depth: skirting boards, casings round doors and windows, window frames set into the wall, and inside sills.
- Corners are closed: walls overlap at the corners, and floors and ceilings run in under the walls, so light no longer leaks through the seams.
- New furniture is placed square to the walls. Before, it could come out skewed on plans that aren't straight up and down.
- The sky light is a little stronger, so rooms under a roof stay readable when the walls above are cut away.

### Fixed
- Floors with a finish (wood, tile and so on) showed black or plain white in the Clean view.
- Stairs added in the plan editor didn't draw on the plan.

## 0.5.0 · 2026-12-14: Product links, floors, sun, condo mode, stairs

### Added
- **Furniture from a product link**: paste the link to a product page and the piece's size, shape and colour are read from the page with Claude, using your own API key. The key is kept in your browser only and sent only to api.anthropic.com. Without a key you can paste the dimensions text instead (for example 84" W x 38" D x 33" H). New shapes: sectional, stool, bench, lamp.
- **Floors tool**: concrete, wood, carpet, tile and vinyl, in several colours and plank or tile sizes. Lay a floor in one room, on a whole floor, or in every indoor room.
- **Sun by location**: search for a city or use your location, set which way the home faces, and the sun follows the real sky for the date and time. The plan editor shows a north arrow.
- **Condo / apartment mode**: windows only on the outside walls. They can be picked automatically or chosen, and there's a button to clear windows found on shared walls.
- **Stair styles**: solid, open risers and floating (see-through), in wood, concrete, white or black. Railings can be glass, a handrail or none, with the side against a wall left open. The floor above gets a stairwell.
- "Add a balcony here" on a floor tap outside the rooms.

### Changed
- "Remake from scans" no longer turns tall furniture (wardrobes, shelving) into walls. It no longer keeps rooms seen in mirror reflections, and it is stricter about windows and mirrors. It now finds balconies from a step down, railings or an open sky, and never marks the main room as outdoors.

### Removed
- The fine-tune arrow pad and Snap under stitching.

## 0.4.0 · 2026-12-13: Tags, clean rebuild, furniture, presets, new look

### Added
- Detection and hand tagging of windows, doors (single, sliding glass, barn), mirrors, railings, stairs and balconies (Label tool and plan editor).
- The clean model is rebuilt from the plan alone: walls cut round openings, glass, frames, door leaves, railings, stairs, floor slabs and ceilings.
- Furniture catalogue: place, drag and edit pieces, and save your own.
- Presets: save, load, update, export and import whole houses.
- Left tool rail (Move, Label, Upload, Furniture, Lighting, Plan, Presets), so a one-finger drag does the tool's job instead of always panning.

### Changed
- Neutral cool black theme.

## 0.3.0 · 2026-12-13: Storeys and the plan editor

### Added
- A floor plan for each storey (lofts are detected), built from walkable floor so mirror reflections and views through windows are left out. Each wall has its own height, so railings show as low walls.
- Stitching across storeys.
- Full-screen plan editor: drag corners and walls, type lengths and heights, add or delete corners, rooms, columns and floors, with undo and redo. What the scans saw is shown underneath.
- Option to hide the parts of the scans outside the plan.

## 0.2.0 · 2026-12-13: Auto-stitch and clean floor plans

### Added
- Auto-stitch lines up all shown scans with no tapping. Results are graded good, check or not moved, with Undo.
- Clean floor plan from the scans: straight walls, shown as a 3D wall model (Scans / Clean / Both) and as a 2D drawing with wall lengths and areas, which you can download.

## 0.1.0 · 2026-12-13: First version

- Room Planner as a static web app that installs on your phone and works offline. It is hosted on GitHub Pages and loads GLB and OBJ scans.
