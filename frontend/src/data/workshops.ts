/**
 * Guided workshop plan: four workshops, 40 steps, mapped onto the real build state.
 *
 * Workshop 1 — Motherboard Assembly (bench)
 * Workshop 2 — Computer Case Assembly (case + cable management)
 * Workshop 3 — External Connections (desk)
 * Workshop 4 — Startup and Testing (power-on station + troubleshooting lab)
 */
import {
  bootStatus, connectedTo, fanCablesOk, gpuPowerOk, guideOf, hasAnyConnection, hasCategory, hasConnection,
  hasSlot, installedOf, isConfirmed, missingRequired, postRan, postResult, sataStorageOk, stageOk, stageStatus,
  type GuideCtx, type GuideStep, type WorkshopDef,
} from "../lib/guide";

/* ------------------------------------------------------------------ shared helpers */
const allOf = (...fns: ((ctx: GuideCtx) => boolean)[]) => (ctx: GuideCtx) => fns.every((f) => f(ctx));
const usbLinked = (ctx: GuideCtx, category: string) => {
  const items = installedOf(ctx, category);
  return items.length > 0 && items.every(({ comp }) => connectedTo(ctx, ["usb"], comp.id));
};
const wiringComplete = allOf(
  (ctx) => hasCategory(ctx, "case") && hasCategory(ctx, "psu"),
  (ctx) => missingRequired(ctx) === 0,
  gpuPowerOk,
  sataStorageOk,
  fanCablesOk,
);

function wiringStatus(ctx: GuideCtx): string {
  const out: string[] = [];
  const missing = ctx.payload.cables?.missing_required || [];
  if (missing.length) out.push(`Missing required: ${missing.map((m) => m.label).join(", ")}.`);
  if (!gpuPowerOk(ctx)) out.push("The graphics card still needs its PCIe / 12V-2x6 power cable.");
  if (!sataStorageOk(ctx)) out.push("A SATA drive is missing its data or power cable.");
  if (!fanCablesOk(ctx)) out.push("A case fan is not plugged into a chassis fan header.");
  return out.length ? out.join(" ") : "All required and device cables are connected.";
}

const boardReady = (ctx: GuideCtx) =>
  hasCategory(ctx, "motherboard") && hasCategory(ctx, "cpu") && hasCategory(ctx, "ram") &&
  hasSlot(ctx, "m2_") && hasCategory(ctx, "thermal_paste") && hasCategory(ctx, "cooler") &&
  hasAnyConnection(ctx, ["cpu_fan", "pump"]);

/* ================================================================== WORKSHOP 1 */
const WS1: GuideStep[] = [
  {
    id: "ws1-prepare", title: "Prepare the workstation",
    short: "Place the PC case on the antistatic bench and remove the side panel.",
    detail: "A clean, grounded bench protects the components from static discharge. Put the case on the antistatic mat with the open side facing you, remove the side panel and keep the screws in a tray. In this simulator the case is the assembly fixture for the motherboard.",
    area: "bench", category: "case", anchor: "case", camera: "default",
    help: {
      location: "Workbench, centre of the workshop — the case stands on the antistatic mat.",
      tech: "A mid-tower case gives the board a grounded tray, cable routing cut-outs and room for the cooler and graphics card.",
      safety: "Wear an antistatic wrist strap or touch an unpainted metal part of the case before touching any board. Never work on carpet.",
      mistakes: ["Working on a carpet or wearing wool — a static spark can destroy a motherboard.", "Losing the side-panel screws; keep them in a magnetic tray.", "Forcing a panel that slides instead of swinging open."],
    },
    done: (ctx) => hasCategory(ctx, "case"),
    status: (ctx) => {
      if (!hasCategory(ctx, "case")) return "No case installed yet. Pick a case in the inventory (Cases) and place it on the bench.";
      if (ctx.payload.state.caseOpen === false) return "Case on the bench. The side panel is closed — open it from the inspection toolbar when you need access to the interior.";
      return "Case on the bench and open. Ready for the motherboard.";
    },
  },
  {
    id: "ws1-board", title: "Prepare the motherboard",
    short: "Lower the motherboard onto the standoffs and align it with the rear I/O.",
    detail: "Hold the board by its edges, line the mounting holes up with the standoffs and the rear connectors with the I/O cut-out, then lay it down flat. Do not press on the socket or the capacitors.",
    area: "bench", category: "motherboard", anchor: "mb", camera: "internal",
    help: {
      location: "Centre of the case — the board sits on the brass standoffs against the rear I/O shield.",
      tech: "ATX, Micro-ATX and Mini-ITX boards have different hole patterns; the case must list the board's form factor as supported.",
      safety: "Hold the board by its edges and avoid touching the gold contacts and the socket pins.",
      mistakes: ["Installing a board whose form factor the case does not support (rejected: INCOMPATIBLE_FORM_FACTOR).", "Trapping a front-panel cable under the board.", "Over-tightening the mounting screws and cracking the PCB."],
    },
    done: (ctx) => hasCategory(ctx, "motherboard"),
    status: (ctx) => {
      if (!hasCategory(ctx, "case")) return "Install a case on the bench first.";
      return hasCategory(ctx, "motherboard") ? "Motherboard mounted on the standoffs." : "No motherboard installed yet — choose one in Motherboards.";
    },
  },
  {
    id: "ws1-cpu", title: "Install the CPU",
    short: "Open the socket lever, match the golden triangle with the corner marker and seat the processor.",
    detail: "Lift the retention lever and the load plate. Hold the processor by its edges, align the golden triangle with the marker on the socket and lower it straight down. The CPU should drop into place with no force at all.",
    area: "bench", category: "cpu", anchor: "cpu_socket", camera: "closeup",
    help: {
      location: "CPU socket, upper centre of the motherboard.",
      tech: "Intel LGA sockets carry the pins in the socket; AMD AM5 carries them on the CPU. The CPU must match the board's socket (LGA1700, AM5, ...).",
      safety: "Never push a CPU into the socket. If it does not sit flat, lift it and check the orientation.",
      mistakes: ["Wrong orientation — press R while holding the CPU to rotate it 90° (rejected: INVALID_ORIENTATION).", "Touching the socket pins or the gold pads on the underside of the CPU.", "Choosing a CPU with a different socket to the board (rejected: INCOMPATIBLE_SOCKET)."],
    },
    done: (ctx) => hasCategory(ctx, "cpu"),
    status: (ctx) => {
      if (!hasCategory(ctx, "motherboard")) return "Install the motherboard before the CPU.";
      return hasCategory(ctx, "cpu") ? "Processor seated in the socket." : "No CPU installed yet — choose one in CPUs.";
    },
  },
  {
    id: "ws1-cpu-secure", title: "Secure the CPU",
    short: "Close the load plate and lock the retention lever under its tab.",
    detail: "Lower the load plate over the processor and press the retention lever down until it hooks under the retention tab. You should feel a firm, even resistance — never force it.",
    area: "bench", category: "cpu", anchor: "cpu_socket", camera: "closeup",
    confirm: true, confirmLabel: "Lock the socket lever & load plate",
    help: {
      location: "Retention lever at the side of the CPU socket.",
      tech: "The load plate presses the processor against the socket contacts. The lever locks the plate and keeps the contact pressure constant.",
      safety: "If the lever needs a lot of force the CPU is not seated flat — release it and check the orientation.",
      mistakes: ["Closing the plate while the CPU is tilted.", "Leaving the lever up: the CPU is not pressed onto the contacts and the system will not start."],
    },
    done: (ctx) => isConfirmed(ctx, "ws1-cpu-secure"),
    available: (ctx) => hasCategory(ctx, "cpu"),
    status: (ctx) => (!hasCategory(ctx, "cpu") ? "Install the CPU first." : isConfirmed(ctx, "ws1-cpu-secure") ? "Socket locked — the CPU is secured." : "CPU seated. Lock the retention lever to clamp the load plate."),
  },
  {
    id: "ws1-ram", title: "Install RAM",
    short: "Open the DIMM slot latches and press each memory module straight down until it clicks.",
    detail: "Match the off-centre notch on the module with the key in the slot, open both latches, then press both ends of the module firmly until the latches snap shut. Install identical modules in pairs to enable dual-channel mode.",
    area: "bench", category: "ram", anchor: "dimm", camera: "closeup",
    help: {
      location: "DIMM slots to the right of the CPU socket.",
      tech: "The memory generation (DDR4 or DDR5) must match the board. Populate matching slots (A2 + B2 on most boards) for dual-channel bandwidth.",
      safety: "Hold modules by the edges and never touch the gold contacts.",
      mistakes: ["Installing DDR5 in a DDR4 board (rejected: INCOMPATIBLE_RAM).", "Pressing only one end of the module so it sits at an angle.", "Installing more modules than the board has DIMM slots (rejected: DIMM_SLOTS_FULL)."],
    },
    done: (ctx) => hasCategory(ctx, "ram"),
    status: (ctx) => {
      if (!hasCategory(ctx, "motherboard")) return "Install the motherboard before memory.";
      return hasCategory(ctx, "ram") ? "Memory installed." : "No memory installed yet — choose a kit in RAM.";
    },
  },
  {
    id: "ws1-m2", title: "Install the M.2 SSD",
    short: "Seat an M.2 drive in the M2_1 slot and secure it with the M.2 screw.",
    detail: "Slide the M.2 drive into the M.2 slot at a shallow angle, press it flat onto the standoff and fix it with the M.2 screw. NVMe drives are the fastest boot option.",
    area: "bench", category: "storage", anchor: "storage", camera: "closeup",
    help: {
      location: "M.2 slot below the CPU socket, between the PCIe slots.",
      tech: "M.2 NVMe drives use PCIe lanes; M.2 SATA drives use the SATA controller and are far slower. Key M is the common NVMe key.",
      safety: "Handle the drive by its edges — the controller and NAND chips are sensitive to static.",
      mistakes: ["Forcing an M.2 SATA (B+M key) drive into an NVMe-only slot (rejected: INCOMPATIBLE_STORAGE).", "Forgetting the M.2 screw so the drive lifts and loses contact."],
    },
    done: (ctx) => hasSlot(ctx, "m2_"),
    status: (ctx) => {
      if (!hasCategory(ctx, "motherboard")) return "Install the motherboard before an M.2 drive.";
      return hasSlot(ctx, "m2_") ? "M.2 drive installed on the board." : "No M.2 drive installed yet — choose an NVMe (or M.2 SATA) drive in Storage.";
    },
  },
  {
    id: "ws1-paste", title: "Apply thermal paste",
    short: "Place a pea-sized dot of thermal paste in the centre of the CPU heat spreader.",
    detail: "Thermal paste fills the microscopic air gaps between the CPU and the base of the cooler. A single pea-sized dot in the centre spreads out under mounting pressure — more is not better.",
    area: "bench", category: "thermal_paste", anchor: "cpu_socket", camera: "closeup",
    help: {
      location: "Centre of the CPU heat spreader (the metal lid on top of the processor).",
      tech: "A dot of about 4–5 mm is enough for a desktop CPU. The paste is only needed once per cooler mounting.",
      safety: "Keep paste off the socket and the board components. Clean up with isopropyl alcohol and a lint-free wipe.",
      mistakes: ["Forgetting paste: the CPU overheats and throttles under load.", "Using too much paste so it spills over the socket.", "Applying paste before the CPU is in the socket."],
    },
    done: (ctx) => hasCategory(ctx, "thermal_paste"),
    status: (ctx) => {
      if (!hasCategory(ctx, "cpu")) return "Install the CPU before applying thermal paste.";
      return hasCategory(ctx, "thermal_paste") ? "Thermal paste applied." : "No thermal paste applied yet — choose it in Tools.";
    },
  },
  {
    id: "ws1-cooler", title: "Install the CPU cooler",
    short: "Lower the cooler onto the CPU and tighten it evenly in a diagonal pattern.",
    detail: "Remove the protective film from the cooler base, set it squarely on the processor and tighten the mounting screws or push pins diagonally, a little at a time, so the pressure stays even.",
    area: "bench", category: "cooler", anchor: "cpu_cooler", camera: "closeup",
    help: {
      location: "On top of the CPU, centred on the socket.",
      tech: "Air coolers must fit under the case's cooler clearance; liquid coolers need a radiator mount the case supports. The cooler must support the CPU socket.",
      safety: "Tighten fasteners diagonally in small steps — never fully tighten one corner first.",
      mistakes: ["Choosing a cooler that does not support the CPU socket (rejected: INCOMPATIBLE_COOLER_SOCKET).", "A cooler taller than the case allows (rejected: COOLER_TOO_TALL).", "Leaving the protective film on the cooler base."],
    },
    done: (ctx) => hasCategory(ctx, "cooler"),
    status: (ctx) => {
      if (!hasCategory(ctx, "cpu")) return "Install the CPU before the cooler.";
      return hasCategory(ctx, "cooler") ? "CPU cooler installed." : "No CPU cooler installed yet — choose one in Cooling systems.";
    },
  },
  {
    id: "ws1-fan", title: "Connect the CPU fan",
    short: "Plug the cooler fan cable into the CPU_FAN header on the motherboard.",
    detail: "Pick the CPU fan cable in the Cables tab, then click the cooler fan connector and the CPU_FAN header in the 3D scene. An all-in-one liquid cooler uses its pump connector instead.",
    area: "bench", cables: ["cpu_fan", "pump"], anchor: "cpu_fan", camera: "closeup",
    help: {
      location: "CPU_FAN header at the top edge of the board, next to the memory slots.",
      tech: "The CPU_FAN header powers, controls and monitors the cooler fan. A pump on an AIO cooler plugs into the PUMP header.",
      safety: "Never start a CPU without its cooler connected — the processor can overheat within seconds.",
      mistakes: ["Plugging the fan into a chassis fan header — the board reports a CPU fan error.", "Leaving the fan unplugged: POST is blocked by the cooling check."],
    },
    done: (ctx) => hasAnyConnection(ctx, ["cpu_fan", "pump"]),
    status: (ctx) => {
      if (!hasCategory(ctx, "cooler")) return "Install the CPU cooler first.";
      return hasAnyConnection(ctx, ["cpu_fan", "pump"]) ? "CPU fan connected." : "Missing required connection: CPU fan connector (CPU_FAN).";
    },
  },
  {
    id: "ws1-inspect", title: "Inspect the completed motherboard",
    short: "Check that the CPU, memory, M.2 drive, paste, cooler and fan connector are all correct.",
    detail: "Review the assembly: memory modules level and latched, M.2 screw fitted, cooler sitting flat, fan cable routed clear of the fan blades. Run the inspection to confirm and check the compatibility report.",
    area: "bench", anchor: "mb", camera: "bench",
    confirm: true, confirmLabel: "Run inspection & confirm",
    help: {
      location: "The whole motherboard assembly on the bench.",
      tech: "Before the board goes into the case, verify: CPU locked, RAM latched, M.2 secured, thermal paste applied, cooler tight, CPU fan connected.",
      safety: "Touch the case metal before handling the board again; static damage is invisible.",
      mistakes: ["Skipping the fan connection.", "Leaving a RAM latch open.", "Forgetting the M.2 screw."],
    },
    done: (ctx) => isConfirmed(ctx, "ws1-inspect"),
    available: boardReady,
    status: (ctx) => {
      if (!boardReady(ctx)) return "The assembly is not complete yet: check the steps above (CPU, RAM, M.2, paste, cooler, CPU fan).";
      if (isConfirmed(ctx, "ws1-inspect")) return "Inspection complete — the motherboard assembly is ready to go into the case.";
      const bad = ctx.payload.compatibility?.counts?.INCOMPATIBLE || 0;
      return bad ? `${bad} compatibility problem(s) found. Review the Compatibility tab before confirming.` : "All checks pass. Confirm the inspection to finish this workshop.";
    },
  },
];

/* ================================================================== WORKSHOP 2 */
const WS2: GuideStep[] = [
  {
    id: "ws2-inspect-case", title: "Inspect the case",
    short: "Check the chassis, drive cages, fan mounts and front-panel cables before installing anything.",
    detail: "Look over the case: panels straight, drive cages and fan mounts intact, the front-panel cable bundle (power switch, reset switch, LEDs, USB, audio) present and undamaged.",
    area: "case", anchor: "case", camera: "default",
    confirm: true, confirmLabel: "Confirm case inspection",
    help: {
      location: "The chassis on the workbench.",
      tech: "A mid-tower ATX case typically offers several fan mounts, 2.5\" and 3.5\" drive bays and support for ATX, Micro-ATX and Mini-ITX boards.",
      safety: "Work with the open side facing you and the case resting flat on the mat.",
      mistakes: ["Starting the build before checking that the case supports the motherboard form factor.", "Missing a damaged front-panel connector until the power button does not work."],
    },
    done: (ctx) => isConfirmed(ctx, "ws2-inspect-case"),
    available: (ctx) => hasCategory(ctx, "case"),
    status: (ctx) => (!hasCategory(ctx, "case") ? "No case installed yet. Place one on the bench in the Motherboard Assembly Bench." : isConfirmed(ctx, "ws2-inspect-case") ? "Case inspected." : "Inspect the case and confirm to continue."),
  },
  {
    id: "ws2-standoffs", title: "Check the motherboard standoffs",
    short: "Make sure a standoff is fitted in every mounting hole position used by the board and none extra.",
    detail: "Standoffs hold the motherboard off the metal tray. Count them against the board's mounting holes: one in every used position, none where the board has no hole.",
    area: "case", anchor: "mb", camera: "internal",
    confirm: true, confirmLabel: "Confirm standoff positions",
    help: {
      location: "On the motherboard tray inside the case.",
      tech: "Brass standoffs align with the board's mounting holes. An extra standoff under the PCB can short-circuit it.",
      safety: "Fit or remove standoffs with the case empty and the power disconnected.",
      mistakes: ["A missing standoff lets the board flex when the cooler or memory is pressed.", "An extra standoff touching the back of the board."],
    },
    done: (ctx) => isConfirmed(ctx, "ws2-standoffs"),
    available: (ctx) => hasCategory(ctx, "case"),
    status: (ctx) => (!hasCategory(ctx, "case") ? "Install a case first." : isConfirmed(ctx, "ws2-standoffs") ? "Standoffs checked." : "Check the standoff positions and confirm."),
  },
  {
    id: "ws2-mb", title: "Install the motherboard",
    short: "Lower the board into the case onto the standoffs and align it with the rear I/O.",
    detail: "If the motherboard is not mounted yet, lower it into the case so the rear connectors line up with the I/O cut-out and the holes sit on the standoffs.",
    area: "case", category: "motherboard", anchor: "mb", camera: "internal",
    help: {
      location: "Centre of the case, on the motherboard tray.",
      tech: "The board's rear I/O must line up with the cut-out in the back of the case.",
      safety: "Hold the board by its edges and do not press on the socket or components.",
      mistakes: ["Installing a form factor the case does not support.", "Trapping cables under the board."],
    },
    done: (ctx) => hasCategory(ctx, "motherboard"),
    status: (ctx) => (hasCategory(ctx, "motherboard") ? "Motherboard installed in the case." : "No motherboard installed yet — choose one in Motherboards."),
  },
  {
    id: "ws2-mb-secure", title: "Secure the motherboard",
    short: "Fit and tighten the mounting screws in every standoff.",
    detail: "Fit a motherboard screw in every standoff and tighten until snug. Do not crush the board — the screw should hold the PCB against the standoff without bending it.",
    area: "case", anchor: "mb", camera: "internal",
    confirm: true, confirmLabel: "Tighten the mounting screws",
    help: {
      location: "The mounting holes around the edge and centre of the motherboard.",
      tech: "Motherboard screws are usually Phillips #2 with a coarse thread that cuts into the brass standoff.",
      safety: "Tighten in a cross pattern, a little at a time.",
      mistakes: ["Skipping a screw so the board flexes.", "Over-tightening and cracking the PCB."],
    },
    done: (ctx) => isConfirmed(ctx, "ws2-mb-secure"),
    available: (ctx) => hasCategory(ctx, "motherboard"),
    status: (ctx) => (!hasCategory(ctx, "motherboard") ? "Install the motherboard first." : isConfirmed(ctx, "ws2-mb-secure") ? "Motherboard secured." : "Tighten the mounting screws and confirm."),
  },
  {
    id: "ws2-psu", title: "Install the PSU",
    short: "Slide the power supply into the bottom bay with its fan facing the floor vent.",
    detail: "Place the power supply in the bay, usually at the bottom rear of the case, with the fan facing the vent in the floor. Make sure the unit fits the case's power supply form factor.",
    area: "case", category: "psu", anchor: "psu_bay", camera: "default",
    help: {
      location: "PSU bay at the bottom rear of the case.",
      tech: "ATX power supplies fit ATX cases. Choose a wattage above the estimated peak draw — the power engine shows the recommended value.",
      safety: "Keep the power supply unplugged from the wall while mounting it.",
      mistakes: ["Mounting the PSU with the fan blowing against a solid panel.", "Choosing a PSU that the case does not accept (rejected: INCOMPATIBLE_PSU_FORM_FACTOR)."],
    },
    done: (ctx) => hasCategory(ctx, "psu"),
    status: (ctx) => (!hasCategory(ctx, "case") ? "Install a case first." : hasCategory(ctx, "psu") ? "Power supply installed." : "No power supply installed yet — choose one in Power supplies."),
  },
  {
    id: "ws2-atx24", title: "Connect the 24-pin ATX",
    short: "Connect the main 24-pin ATX power cable from the PSU to the motherboard.",
    detail: "Pick the 24-pin ATX cable in the Cables tab, click the 24-pin connector on the power supply, then click the 24-pin header on the right edge of the motherboard.",
    area: "cables", cables: ["atx24"], anchor: "mb_power", camera: "internal",
    help: {
      location: "Right edge of the motherboard, next to the memory slots; 24-pin socket on the PSU.",
      tech: "The 24-pin ATX connector supplies +3.3 V, +5 V and +12 V rails to the board and is the main power feed.",
      safety: "The connector is keyed — never force it. It should click into place.",
      mistakes: ["Not pushing the connector in until the latch clicks.", "Forgetting the 24-pin entirely: the board gets no standby power."],
    },
    done: (ctx) => hasConnection(ctx, "atx24"),
    status: (ctx) => {
      if (!hasCategory(ctx, "psu")) return "Install the power supply first.";
      return hasConnection(ctx, "atx24") ? "24-pin ATX power connected." : "Missing required connection: 24-pin ATX motherboard power.";
    },
  },
  {
    id: "ws2-eps8", title: "Connect the CPU power",
    short: "Connect the 8-pin EPS cable from the PSU to the CPU power header at the top of the board.",
    detail: "Pick the 8-pin EPS cable, click the EPS connector on the PSU and then the 8-pin CPU power header near the top edge of the motherboard.",
    area: "cables", cables: ["eps8"], anchor: "cpu_power", camera: "internal",
    help: {
      location: "Top edge of the motherboard, near the CPU socket and VRM heatsinks.",
      tech: "The 8-pin EPS connector feeds the voltage regulator module that powers the CPU. It is separate from the 24-pin cable.",
      safety: "Route the cable behind the tray before plugging it in if possible.",
      mistakes: ["Confusing the 8-pin EPS with a PCIe 6+2 cable — they are keyed differently.", "Leaving it unplugged: the board powers up but the CPU never starts."],
    },
    done: (ctx) => hasConnection(ctx, "eps8"),
    status: (ctx) => {
      if (!hasCategory(ctx, "psu")) return "Install the power supply first.";
      return hasConnection(ctx, "eps8") ? "CPU power connected." : "Missing required connection: 8-pin EPS CPU power.";
    },
  },
  {
    id: "ws2-front", title: "Connect the front-panel cables",
    short: "Connect the power switch, reset switch and LED cables from the case front panel to the F_PANEL header.",
    detail: "The power switch is required; the reset switch and the two LED cables are recommended. Each is a separate cable in the Cables tab: connect the case front-panel end to the motherboard F_PANEL header.",
    area: "cables", cables: ["fp_power", "fp_reset", "fp_power_led", "fp_hdd_led"], anchor: "front_panel", camera: "internal",
    help: {
      location: "Front-panel header at the bottom right corner of the motherboard.",
      tech: "PWR_SW and RESET are momentary switches; PWR_LED and HDD_LED are polarity-sensitive (the + pin is marked on the board).",
      safety: "Check the case manual or the silkscreen next to the header for pin positions.",
      mistakes: ["Connecting the power LED the wrong way round so it never lights.", "Leaving the power switch unplugged: the front button does nothing."],
    },
    done: (ctx) => hasConnection(ctx, "fp_power"),
    status: (ctx) => {
      if (hasConnection(ctx, "fp_power")) {
        const extras = ["fp_reset", "fp_power_led", "fp_hdd_led"].filter((t) => hasConnection(ctx, t)).length;
        return `Power switch connected. Recommended extras connected: ${extras}/3.`;
      }
      return "Missing required connection: front panel power switch (PWR_SW).";
    },
  },
  {
    id: "ws2-storage", title: "Install storage",
    short: "Fit an M.2 drive on the board or mount a 2.5\" / 3.5\" SATA drive in the drive bay.",
    detail: "An M.2 drive already fitted in the bench workshop counts as installed storage. You can also mount a 2.5\" SSD or 3.5\" hard drive in the drive cage — remember that SATA drives need both a data cable and a power cable.",
    area: "case", category: "storage", anchor: "storage", camera: "internal",
    help: {
      location: "M.2 slots on the motherboard, or the drive cage at the front of the case.",
      tech: "NVMe M.2 drives are the fastest boot devices. SATA SSDs and hard drives are mounted in bays and need two cables.",
      safety: "Handle drives by the edges; do not drop hard drives — the platters are fragile.",
      mistakes: ["Mounting a 3.5\" drive in a 2.5\" bay (rejected: INCOMPATIBLE_STORAGE).", "Forgetting the SATA data or power cable on a bay drive."],
    },
    done: (ctx) => hasCategory(ctx, "storage"),
    status: (ctx) => (hasCategory(ctx, "storage") ? "Storage installed." : "No storage installed yet — choose an M.2 or SATA drive in Storage."),
  },
  {
    id: "ws2-gpu", title: "Install the GPU",
    short: "Seat the graphics card in the PCIe x16 slot closest to the CPU and secure the bracket.",
    detail: "Remove the expansion slot covers the card needs, push the PCIe retention latch open, press the card into the x16 slot and fix the bracket with a screw.",
    area: "case", category: "gpu", anchor: "gpu", camera: "default",
    help: {
      location: "PCIe x16 slot closest to the CPU; rear expansion slots on the back of the case.",
      tech: "The card must fit the case length and slot thickness, and its auxiliary power connectors (8-pin PCIe or 12V-2x6) must be fed by the PSU.",
      safety: "Support the card while pressing it into the slot; do not bend the bracket.",
      mistakes: ["A card longer than the case clearance (rejected: GPU_TOO_LONG).", "Forgetting the PCIe power cable: POST fails the graphics check.", "Not pushing the retention latch back so the card can work loose."],
    },
    done: (ctx) => hasCategory(ctx, "gpu"),
    status: (ctx) => (hasCategory(ctx, "gpu") ? "Graphics card installed." : "No graphics card installed yet — choose one in GPUs."),
  },
  {
    id: "ws2-fans", title: "Install case fans",
    short: "Mount at least one chassis fan on an available fan mount.",
    detail: "Fit a fan to a case fan mount with its airflow arrow pointing the way you want the air to travel: front and bottom intake, rear and top exhaust.",
    area: "case", category: "fan", anchor: "fans", camera: "default",
    help: {
      location: "Front, rear, top or bottom fan mounts of the case.",
      tech: "Each fan needs a free chassis fan header on the motherboard. The CPU_FAN header is reserved for the CPU cooler.",
      safety: "Keep fingers and cables clear of the fan blades when the system is powered.",
      mistakes: ["Installing more fans than the board has free headers (rejected: NO_FAN_HEADER).", "Mounting every fan as exhaust so the case runs negative pressure and fills with dust."],
    },
    done: (ctx) => hasCategory(ctx, "fan"),
    status: (ctx) => (!hasCategory(ctx, "case") ? "Install a case first." : hasCategory(ctx, "fan") ? "Case fan installed." : "No case fan installed yet — choose one in Fans."),
  },
  {
    id: "ws2-cables", title: "Connect the remaining cables",
    short: "Connect GPU power, SATA data and power for bay drives, case fan cables and optional front USB / audio.",
    detail: "Work through the Cables tab: the graphics card needs its PCIe (or 12V-2x6) power, every SATA drive needs data and power, every case fan must be plugged into a chassis fan header. Front USB and HD audio are optional but recommended.",
    area: "cables", anchor: "gpu_power", camera: "internal",
    help: {
      location: "PSU modular sockets, GPU power sockets, drive connectors and headers on the bottom edge of the board.",
      tech: "PCIe 8-pin cables feed the graphics card; SATA power feeds drives; SATA data links drives to the board; chassis fan cables go to SYS_FAN / CHA_FAN headers.",
      safety: "Only use cables that came with your power supply — pinouts on the PSU side are not universal.",
      mistakes: ["Using a PCIe cable for the CPU power header — the keying differs and it can short the board.", "Daisy-chaining too many drives on one SATA power cable.", "Leaving a case fan unplugged so it never spins."],
    },
    done: wiringComplete,
    status: wiringStatus,
  },
  {
    id: "ws2-manage", title: "Manage cables",
    short: "Route the cables behind the tray, bundle them with ties and keep them clear of fans.",
    detail: "Feed the 24-pin, EPS and front-panel cables through the routing cut-outs behind the motherboard tray, pull them snug and secure them with cable ties. Nothing should touch a fan blade or block airflow.",
    area: "cables", anchor: "mb", camera: "internal",
    confirm: true, confirmLabel: "Confirm cable routing & tidy",
    help: {
      location: "Cable routing cut-outs behind the motherboard tray and the cable tie points on the frame.",
      tech: "Good routing improves airflow, looks clean and prevents cables from being pulled loose when the side panel goes on.",
      safety: "Do not over-tighten cable ties — they can cut insulation.",
      mistakes: ["Cables hanging in front of the CPU fan or graphics card fans.", "Trapping a cable under the side panel so it presses on the board."],
    },
    done: (ctx) => isConfirmed(ctx, "ws2-manage"),
    available: wiringComplete,
    status: (ctx) => (!wiringComplete(ctx) ? wiringStatus(ctx) : isConfirmed(ctx, "ws2-manage") ? "Cables routed and tidy." : "Cables are connected. Route and tidy them, then confirm."),
  },
  {
    id: "ws2-close", title: "Close the case",
    short: "Refit the side panel and check that it sits flush on the frame.",
    detail: "Slide the side panel back into its tabs and press it shut. Make sure no cable is trapped and every panel clip engages.",
    area: "case", anchor: "case", camera: "default",
    help: {
      location: "Left side panel of the case.",
      tech: "The side panel completes the chassis airflow path and keeps dust and fingers out of the fans.",
      safety: "Check that no cable is pinched along the edge before pressing the panel on.",
      mistakes: ["Trapping a fan cable under the panel.", "Closing the case before the front-panel cables are connected."],
    },
    done: (ctx) => hasCategory(ctx, "case") && ctx.payload.state.caseOpen === false,
    status: (ctx) => {
      if (!hasCategory(ctx, "case")) return "No case installed.";
      return ctx.payload.state.caseOpen === false ? "Side panel fitted — the case is closed." : "The side panel is still open. Close it from the inspection toolbar or by clicking the side panel in 3D.";
    },
  },
];

/* ================================================================== WORKSHOP 3 */
const WS3: GuideStep[] = [
  {
    id: "ws3-monitor", title: "Position the monitor",
    short: "Place the monitor on the desk in front of the case.",
    detail: "Put the display on the desk so you can see it while you work, with its video input ports facing the back of the case.",
    area: "external", category: "monitor", anchor: "monitor", camera: "desk",
    help: {
      location: "Desk in front of the case (left side of the 3D workshop).",
      tech: "Choose a monitor with an input that matches a video output on your graphics card or motherboard (HDMI or DisplayPort).",
      safety: "Lift the monitor with both hands and keep the stand stable.",
      mistakes: ["Placing the monitor with no matching input for the GPU outputs.", "Connecting the display cable to the motherboard while a graphics card is installed — the GPU outputs are used instead."],
    },
    done: (ctx) => hasCategory(ctx, "monitor"),
    status: (ctx) => (hasCategory(ctx, "monitor") ? "Monitor positioned." : "No monitor placed yet — choose one in External peripherals."),
  },
  {
    id: "ws3-display", title: "Connect the display cable",
    short: "Connect an HDMI or DisplayPort cable from the graphics card (or rear I/O) to the monitor.",
    detail: "Pick the HDMI or DisplayPort cable in the Cables tab, click the video output on the graphics card (or the motherboard rear I/O if there is no graphics card), then click the matching input on the monitor.",
    area: "external", cables: ["hdmi", "displayport"], anchor: "monitor", camera: "desk",
    help: {
      location: "Rear of the graphics card (or motherboard rear I/O) and the back of the monitor.",
      tech: "DisplayPort carries higher refresh rates and adaptive sync; HDMI is universal. Use the output on the graphics card when one is installed.",
      safety: "Do not force a connector — HDMI and DisplayPort are keyed differently.",
      mistakes: ["Connecting the cable to the motherboard while a graphics card is installed.", "Choosing a cable type the monitor does not accept."],
    },
    done: (ctx) => hasAnyConnection(ctx, ["hdmi", "displayport"]),
    status: (ctx) => {
      if (!hasCategory(ctx, "monitor")) return "Position the monitor first.";
      return hasAnyConnection(ctx, ["hdmi", "displayport"]) ? "Display cable connected." : "No display cable connected yet — connect an HDMI or DisplayPort cable in the Cables tab.";
    },
  },
  {
    id: "ws3-keyboard", title: "Connect the keyboard",
    short: "Place the keyboard on the desk and plug its USB cable into a USB port.",
    detail: "Put the keyboard in front of the monitor, then connect the USB cable from the keyboard to a USB port on the rear I/O of the motherboard.",
    area: "external", category: "keyboard", anchor: "peripherals", camera: "desk", cables: ["usb"],
    help: {
      location: "Desk in front of the monitor; USB port on the motherboard rear I/O.",
      tech: "USB-A is the common rectangular connector; USB-C is reversible. Keyboards draw little power and work from any USB port.",
      safety: "Do not force a USB plug — it only fits one way.",
      mistakes: ["Placing the keyboard before the USB cable is connected and wondering why it does not respond."],
    },
    done: (ctx) => usbLinked(ctx, "keyboard"),
    status: (ctx) => {
      if (!hasCategory(ctx, "keyboard")) return "No keyboard placed yet — choose one in External peripherals.";
      return usbLinked(ctx, "keyboard") ? "Keyboard connected." : "The keyboard is on the desk but its USB cable is not connected yet.";
    },
  },
  {
    id: "ws3-mouse", title: "Connect the mouse",
    short: "Place the mouse on the desk and plug its USB cable into a USB port.",
    detail: "Place the mouse next to the keyboard and connect its USB cable to a USB port on the rear I/O.",
    area: "external", category: "mouse", anchor: "peripherals", camera: "desk", cables: ["usb"],
    help: {
      location: "Desk beside the keyboard; USB port on the motherboard rear I/O.",
      tech: "An optical mouse needs a flat surface; a mouse pad gives the sensor a consistent texture.",
      safety: "Keep the cable slack so it does not pull on the port.",
      mistakes: ["Connecting the mouse but not the keyboard — you cannot enter the BIOS without both."],
    },
    done: (ctx) => usbLinked(ctx, "mouse"),
    status: (ctx) => {
      if (!hasCategory(ctx, "mouse")) return "No mouse placed yet — choose one in External peripherals.";
      return usbLinked(ctx, "mouse") ? "Mouse connected." : "The mouse is on the desk but its USB cable is not connected yet.";
    },
  },
  {
    id: "ws3-power", title: "Connect the power",
    short: "Plug the mains power cord into the PSU and set its rocker switch to ON.",
    detail: "Plug the power cord into the power supply inlet on the back of the case, connect it to the wall socket and set the PSU rocker switch to the ON position (I).",
    area: "external", anchor: "psu_switch", camera: "rear",
    confirm: true, confirmLabel: "Power cord connected & PSU switch ON",
    help: {
      location: "Rear of the case: PSU inlet and rocker switch at the bottom.",
      tech: "The rocker switch connects mains to the PSU. The motherboard still receives only standby power until the front power button is pressed.",
      safety: "Use the cable that came with the PSU and a socket with a working earth connection.",
      mistakes: ["Leaving the rocker switch at O (off) — the PC seems dead.", "Using a cord with the wrong plug type or a damaged cable."],
    },
    done: (ctx) => isConfirmed(ctx, "ws3-power") && ctx.payload.state.powerSwitch !== false,
    available: (ctx) => hasCategory(ctx, "psu"),
    status: (ctx) => {
      if (!hasCategory(ctx, "psu")) return "Install the power supply first.";
      if (isConfirmed(ctx, "ws3-power") && ctx.payload.state.powerSwitch !== false) return "Mains power connected and PSU switched on.";
      return "Connect the power cord and switch the PSU rocker to ON.";
    },
  },
  {
    id: "ws3-inspect", title: "Inspect all connections",
    short: "Check every external and internal connection before the first power-on.",
    detail: "Review the connection list: monitor and display cable, keyboard, mouse, mains power, plus the internal power, cooling and front-panel cables. Fix anything reported missing before powering on.",
    area: "external", anchor: "monitor", camera: "desk",
    confirm: true, confirmLabel: "Run connection check & confirm",
    help: {
      location: "Around the case: rear I/O panel, PSU inlet and the desk peripherals.",
      tech: "A pre-flight check avoids a failed POST: power cables seated, display on the right output, memory latched, cooler fan connected.",
      safety: "Keep the area around the case clear and the cables out of walkways.",
      mistakes: ["Powering on before checking that the display cable is on the graphics card output.", "Missing a required internal cable and getting a failed POST."],
    },
    done: (ctx) => isConfirmed(ctx, "ws3-inspect"),
    available: (ctx) =>
      hasCategory(ctx, "monitor") && hasAnyConnection(ctx, ["hdmi", "displayport"]) && usbLinked(ctx, "keyboard") && usbLinked(ctx, "mouse") &&
      isConfirmed(ctx, "ws3-power"),
    status: (ctx) => {
      const todo: string[] = [];
      if (!hasCategory(ctx, "monitor")) todo.push("monitor");
      if (!hasAnyConnection(ctx, ["hdmi", "displayport"])) todo.push("display cable");
      if (!usbLinked(ctx, "keyboard")) todo.push("keyboard");
      if (!usbLinked(ctx, "mouse")) todo.push("mouse");
      if (!isConfirmed(ctx, "ws3-power")) todo.push("mains power");
      if (todo.length) return `Still to do: ${todo.join(", ")}.`;
      const missing = missingRequired(ctx);
      if (missing) return `${missing} required internal cable(s) are still missing — see the Cables tab.`;
      if (isConfirmed(ctx, "ws3-inspect")) return "All connections checked. Ready to power on.";
      return "All connections look good. Confirm the inspection.";
    },
  },
  {
    id: "ws3-poweron", title: "Power on",
    short: "Press the front power button and watch the system start its power-on self-test.",
    detail: "Press the power button on the front panel (or click Power On in the testing toolbar). The PSU wakes up, the board starts and POST runs. If POST fails, read the error report and fix the fault before trying again.",
    area: "external", anchor: "case", camera: "frontpanel",
    help: {
      location: "Front top edge of the case — the power button.",
      tech: "The power button shorts the PWR_SW pins on the front-panel header, signalling the PSU to switch on the main rails.",
      safety: "Keep hands away from the fans when the system starts.",
      mistakes: ["Pressing power with the PSU rocker switch off.", "Ignoring a failed POST: fix the reported fault instead of pressing the button repeatedly."],
    },
    done: (ctx) => (postResult(ctx) ? postResult(ctx) !== "FAILED" : isConfirmed(ctx, "ws3-poweron")),
    status: (ctx) => {
      const r = postResult(ctx);
      if (!r) return "Press the power button on the front panel or click Power On.";
      if (r === "FAILED") return "The last power-on failed POST. Open the Hardware Troubleshooting Laboratory, fix the reported fault and power on again.";
      return "System powered on and POST passed.";
    },
  },
];

/* ================================================================== WORKSHOP 4 */
function stageNote(ctx: GuideCtx, stageId: string): string {
  const st = stageStatus(ctx, stageId);
  if (!postRan(ctx)) return "Power on the system first (press the front power button or click Power On).";
  if (st === "PASS") return "Stage passed.";
  if (st === "WARN") return "Stage passed with warnings — review the diagnostics.";
  if (st === "FAIL") return "Stage failed. Open the Hardware Troubleshooting Laboratory to fix the blocking fault, then test again.";
  return "Waiting for the startup sequence.";
}

const WS4: GuideStep[] = [
  {
    id: "ws4-power", title: "Initiate power",
    short: "Press the front power button to wake the PSU and start the board.",
    detail: "With mains power connected and the PSU switch on, pressing the power button closes the PWR_SW circuit. The PSU raises the main rails and the motherboard begins to start.",
    area: "testing", anchor: "case", camera: "frontpanel",
    help: {
      location: "Power button on the front top edge of the case.",
      tech: "The PSU provides +5 V standby continuously; the PWR_ON signal from the board turns on the main outputs.",
      safety: "Keep the case closed and hands away from fans during the test.",
      mistakes: ["Pressing power with the PSU rocker switch off.", "Testing with the 24-pin or EPS cable disconnected."],
    },
    done: (ctx) => postRan(ctx) || isConfirmed(ctx, "ws4-power"),
    status: (ctx) => (postRan(ctx) ? "Power button pressed — startup sequence started." : "Press the power button on the front panel or click Power On in the toolbar."),
  },
  {
    id: "ws4-mb-init", title: "Simulate motherboard initialization",
    short: "The board checks its power rails and releases the CPU from reset.",
    detail: "Once the 24-pin ATX and EPS rails are stable, the motherboard's voltage regulators bring up the CPU rail and the chipset releases the processor from reset.",
    area: "testing", anchor: "mb_power", camera: "internal",
    help: {
      location: "Motherboard: 24-pin ATX header, VRM heatsinks and CPU power header.",
      tech: "Power-good signals must be valid on all rails before the board starts executing firmware.",
      safety: "Do not touch the board while the system is powered.",
      mistakes: ["Missing EPS cable: the board powers up but never releases the CPU.", "Loose 24-pin connector causing intermittent power-good."],
    },
    done: (ctx) => stageOk(ctx, "MOTHERBOARD_INIT") || isConfirmed(ctx, "ws4-mb-init"),
    status: (ctx) => stageNote(ctx, "MOTHERBOARD_INIT"),
  },
  {
    id: "ws4-cpu-init", title: "Initialize CPU",
    short: "The firmware detects the processor, checks the socket and starts the cooler fan.",
    detail: "The board reads the processor's identification, verifies the socket and cooling, and starts the CPU fan. A missing or disconnected cooler stops the sequence here.",
    area: "testing", anchor: "cpu_socket", camera: "closeup",
    help: {
      location: "CPU socket and CPU_FAN header on the motherboard.",
      tech: "The processor must match the socket, and the cooling solution must be able to remove its heat output.",
      safety: "Never run the CPU without a cooler — it can overheat in seconds.",
      mistakes: ["CPU fan not connected to CPU_FAN.", "Cooler rated below the CPU's heat output."],
    },
    done: (ctx) => stageOk(ctx, "CPU_INIT") || isConfirmed(ctx, "ws4-cpu-init"),
    status: (ctx) => stageNote(ctx, "CPU_INIT"),
  },
  {
    id: "ws4-ram-init", title: "Initialize RAM",
    short: "Memory training: the board detects the modules, their capacity and their speed.",
    detail: "The firmware reads the SPD data on each module, trains the memory bus and configures the modules for dual-channel operation when they are installed in matching slots.",
    area: "testing", anchor: "dimm", camera: "closeup",
    help: {
      location: "DIMM slots to the right of the CPU socket.",
      tech: "Memory must match the board's generation (DDR4 or DDR5) and stay within its maximum capacity and slot count.",
      safety: "Never insert or remove memory while the system is powered.",
      mistakes: ["DDR5 kit in a DDR4 board.", "Module not latched so it is not detected."],
    },
    done: (ctx) => stageOk(ctx, "MEMORY_INIT") || isConfirmed(ctx, "ws4-ram-init"),
    status: (ctx) => stageNote(ctx, "MEMORY_INIT"),
  },
  {
    id: "ws4-gpu-init", title: "Detect GPU",
    short: "The firmware looks for a graphics device and checks its power connectors.",
    detail: "The board probes the PCIe x16 slot, identifies the graphics card and checks that its auxiliary power connectors are fed. If no card is installed the integrated graphics of the CPU is used.",
    area: "testing", anchor: "gpu", camera: "default",
    help: {
      location: "PCIe x16 slot and the power connectors on the top edge of the graphics card.",
      tech: "A graphics card with an empty PCIe power socket cannot run at full power and blocks the boot.",
      safety: "Make sure the card is fully seated and the bracket is screwed down.",
      mistakes: ["GPU power cable missing.", "Card not pushed fully into the PCIe slot."],
    },
    done: (ctx) => stageOk(ctx, "GPU_INIT") || isConfirmed(ctx, "ws4-gpu-init"),
    status: (ctx) => stageNote(ctx, "GPU_INIT"),
  },
  {
    id: "ws4-storage", title: "Detect storage",
    short: "The firmware enumerates M.2 and SATA drives and checks that SATA cables are connected.",
    detail: "The board scans the M.2 slots and SATA ports. A SATA drive is only usable when both its data cable and its power cable are connected.",
    area: "testing", anchor: "storage", camera: "internal",
    help: {
      location: "M.2 slots on the motherboard and the SATA ports at the bottom right edge.",
      tech: "A bootable drive with an operating system is needed to finish the boot; the firmware selects the fastest NVMe drive first.",
      safety: "Do not unplug drives while the system is powered.",
      mistakes: ["SATA data cable connected but SATA power missing.", "M.2 drive not screwed down and not detected."],
    },
    done: (ctx) => stageOk(ctx, "STORAGE_DETECT") || isConfirmed(ctx, "ws4-storage"),
    status: (ctx) => stageNote(ctx, "STORAGE_DETECT"),
  },
  {
    id: "ws4-post", title: "Perform POST",
    short: "The power-on self-test checks every subsystem and reports the result.",
    detail: "POST runs the power, board, CPU, memory, graphics, storage and cooling checks. A single beep (or a green result) means the system is ready to boot; a failed check blocks the boot and is recorded as a diagnostic.",
    area: "testing", anchor: "mb", camera: "default",
    help: {
      location: "System-wide — watch the POST report on the monitor.",
      tech: "POST is the firmware's hardware sanity check. Its result decides whether the boot device is loaded.",
      safety: "Read the diagnostics before changing hardware — one fault can mask another.",
      mistakes: ["Ignoring warnings on the POST report.", "Powering off during POST and risking the boot device."],
    },
    done: (ctx) => ["SUCCESS", "SUCCESS_WITH_WARNINGS"].includes(postResult(ctx) || ""),
    status: (ctx) => {
      const r = postResult(ctx);
      if (!r) return "Run the power-on self-test (Power On).";
      if (r === "FAILED") return "POST failed. Use the Troubleshooting Laboratory to locate and repair the blocking fault.";
      return r === "SUCCESS" ? "POST passed — all checked subsystems are good." : "POST passed with warnings. Review the diagnostics.";
    },
  },
  {
    id: "ws4-bios", title: "Enter BIOS",
    short: "Open the BIOS & POST simulator to review the detected hardware and boot order.",
    detail: "After a successful POST, press the firmware setup key to enter BIOS: check that the CPU, memory, graphics and storage are detected, set the clock, choose the boot order and save.",
    area: "testing", anchor: "mb", camera: "internal",
    confirm: true, confirmLabel: "Mark BIOS reviewed",
    link: { to: "/testing", label: "Open BIOS & POST simulator" },
    help: {
      location: "Firmware setup screen — open the Testing Lab's BIOS simulator.",
      tech: "The BIOS/UEFI stores boot order, clock and hardware settings in CMOS memory backed by the CR2032 battery.",
      safety: "Change one setting at a time so you can undo it if the system misbehaves.",
      mistakes: ["Changing the boot order without saving.", "Disabling the only bootable device."],
    },
    done: (ctx) => isConfirmed(ctx, "ws4-bios"),
    available: (ctx) => ["SUCCESS", "SUCCESS_WITH_WARNINGS"].includes(postResult(ctx) || ""),
    status: (ctx) => {
      const r = postResult(ctx);
      if (!r) return "Power on the system first.";
      if (r === "FAILED") return "POST must pass before entering BIOS.";
      return isConfirmed(ctx, "ws4-bios") ? "BIOS reviewed." : "Open the BIOS simulator, review the detected hardware and boot order, then confirm.";
    },
  },
  {
    id: "ws4-os", title: "Simulate operating-system boot",
    short: "The firmware hands over to the boot loader on the fastest bootable drive.",
    detail: "After POST the firmware reads the boot order and loads the boot loader from the first bootable device. With a working boot drive the operating system starts; without one the system reports no bootable device.",
    area: "testing", anchor: "storage", camera: "default",
    help: {
      location: "Boot drive (M.2 NVMe preferred) and the boot order in BIOS.",
      tech: "The firmware boots from the first bootable device in the boot order that passes its checks.",
      safety: "Do not power off while the operating system is loading.",
      mistakes: ["No bootable drive installed or connected.", "Boot order pointing to an empty device."],
    },
    done: (ctx) => bootStatus(ctx) === "BOOTED" || isConfirmed(ctx, "ws4-os"),
    status: (ctx) => {
      const b = bootStatus(ctx);
      if (!b) return "Complete POST first.";
      if (b === "BOOTED") return "Operating system booted successfully — the build is complete.";
      if (b === "BLOCKED_BY_POST_FAILURE") return "Boot is blocked because POST failed.";
      return "No bootable device found: install a storage drive with an operating system and check its cables.";
    },
  },
];

export const WORKSHOPS: WorkshopDef[] = [
  { id: "motherboard-assembly", number: 1, title: "Motherboard Assembly", area: "bench", summary: "Prepare the bench, fit the CPU, memory, M.2 drive, thermal paste and cooler, and connect the CPU fan.", steps: WS1 },
  { id: "case-assembly", number: 2, title: "Computer Case Assembly", area: "case", summary: "Mount the board, install the PSU, wire the power, front panel, drives, GPU and fans, manage the cables and close the case.", steps: WS2 },
  { id: "external-connections", number: 3, title: "External Connections", area: "external", summary: "Set up the monitor, display cable, keyboard, mouse and mains power, inspect everything and power on.", steps: WS3 },
  { id: "startup-testing", number: 4, title: "Startup and Testing", area: "testing", summary: "Follow the startup sequence from power-on through POST, enter BIOS and boot the operating system.", steps: WS4 },
];

export function workshopById(id: string | null | undefined): WorkshopDef | null {
  return WORKSHOPS.find((w) => w.id === id) || null;
}

export function workshopForArea(areaId: string): WorkshopDef {
  const area = areaId;
  if (area === "bench") return WORKSHOPS[0];
  if (area === "external") return WORKSHOPS[2];
  if (area === "testing" || area === "troubleshoot") return WORKSHOPS[3];
  return WORKSHOPS[1];
}

export const TOTAL_GUIDE_STEPS = WORKSHOPS.reduce((n, w) => n + w.steps.length, 0);

/** Confirmation steps that are recorded automatically when a POST completes. */
export function postConfirmations(result: string, boot: string | undefined): string[] {
  const out = ["ws4-power"];
  if (result !== "FAILED") out.push("ws3-poweron");
  if (boot === "BOOTED") out.push("ws4-os");
  return out;
}

export { guideOf };
