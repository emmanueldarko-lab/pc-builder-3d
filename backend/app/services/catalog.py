"""Hardware component catalog, cable definitions, challenges and lessons.

All specifications are representative values compiled from public manufacturer
datasheets. Fields that could not be verified are omitted rather than invented;
engines treat missing fields as UNKNOWN instead of assuming compatibility.
"""
from __future__ import annotations

# ---------------------------------------------------------------------------
# Hardware components
# ---------------------------------------------------------------------------

HARDWARE: list[dict] = [
    # ----------------------------- CASES -----------------------------
    {
        "id": "case-nzxt-h5-flow", "category": "case", "name": "NZXT H5 Flow", "manufacturer": "NZXT",
        "model": "CC-H51FB-01", "price": 95.0,
        "specs": {"form_factor": "Mid Tower", "supported_form_factors": ["ATX", "Micro-ATX", "Mini-ITX"],
                  "max_gpu_length_mm": 365, "max_gpu_slots": 7, "max_cooler_height_mm": 165,
                  "radiator_supports_mm": [120, 240, 280], "fan_mounts": 6, "psu_form_factors": ["ATX"],
                  "drive_bays_2_5": 2, "drive_bays_3_5": 1, "side_panel": "Tempered glass",
                  "dimensions_mm": [446, 227, 464]},
    },
    {
        "id": "case-cm-q300l", "category": "case", "name": "Cooler Master Q300L V2", "manufacturer": "Cooler Master",
        "model": "Q300L V2", "price": 60.0,
        "specs": {"form_factor": "Micro Tower", "supported_form_factors": ["Micro-ATX", "Mini-ITX"],
                  "max_gpu_length_mm": 360, "max_gpu_slots": 4, "max_cooler_height_mm": 159,
                  "radiator_supports_mm": [120, 240], "fan_mounts": 4, "psu_form_factors": ["ATX"],
                  "drive_bays_2_5": 2, "drive_bays_3_5": 1, "side_panel": "Tempered glass",
                  "dimensions_mm": [387, 230, 378]},
    },
    {
        "id": "case-cm-nr200", "category": "case", "name": "Cooler Master NR200P", "manufacturer": "Cooler Master",
        "model": "NR200P", "price": 100.0,
        "specs": {"form_factor": "Mini-ITX", "supported_form_factors": ["Mini-ITX"],
                  "max_gpu_length_mm": 330, "max_gpu_slots": 3, "max_cooler_height_mm": 155,
                  "radiator_supports_mm": [120, 240], "fan_mounts": 4, "psu_form_factors": ["SFX", "SFX-L"],
                  "drive_bays_2_5": 1, "drive_bays_3_5": 1, "side_panel": "Tempered glass",
                  "dimensions_mm": [376, 185, 292]},
    },
    {
        "id": "case-lianli-o11-evo", "category": "case", "name": "Lian Li O11 Dynamic EVO", "manufacturer": "Lian Li",
        "model": "O11DEX", "price": 150.0,
        "specs": {"form_factor": "Mid Tower", "supported_form_factors": ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"],
                  "max_gpu_length_mm": 420, "max_gpu_slots": 7, "max_cooler_height_mm": 167,
                  "radiator_supports_mm": [120, 240, 280, 360], "fan_mounts": 9, "psu_form_factors": ["ATX"],
                  "drive_bays_2_5": 4, "drive_bays_3_5": 2, "side_panel": "Tempered glass",
                  "dimensions_mm": [465, 285, 459]},
    },
    # ----------------------------- CPUs -----------------------------
    {
        "id": "cpu-intel-i5-13600k", "category": "cpu", "name": "Intel Core i5-13600K", "manufacturer": "Intel",
        "model": "i5-13600K", "price": 290.0,
        "specs": {"socket": "LGA1700", "cores": 14, "threads": 20, "base_clock_ghz": 3.5, "boost_clock_ghz": 5.1,
                  "tdp_watts": 125, "max_turbo_power_watts": 181, "memory_support": ["DDR5", "DDR4"],
                  "max_memory_capacity_gb": 192, "integrated_graphics": True, "igpu_model": "Intel UHD Graphics 770",
                  "cooler_included": False},
        "power_connectors": ["EPS 8-pin (motherboard)"],
    },
    {
        "id": "cpu-intel-i7-14700k", "category": "cpu", "name": "Intel Core i7-14700K", "manufacturer": "Intel",
        "model": "i7-14700K", "price": 390.0,
        "specs": {"socket": "LGA1700", "cores": 20, "threads": 28, "base_clock_ghz": 3.4, "boost_clock_ghz": 5.6,
                  "tdp_watts": 125, "max_turbo_power_watts": 253, "memory_support": ["DDR5", "DDR4"],
                  "max_memory_capacity_gb": 192, "integrated_graphics": True, "igpu_model": "Intel UHD Graphics 770",
                  "cooler_included": False, "notes": "14th-generation desktop processor; 600/700-series boards may need a BIOS update."},
        "compatibility_rules": {"bios_warning_chipsets": ["B760", "Z690", "H610", "B660"]},
    },
    {
        "id": "cpu-amd-r5-7600x", "category": "cpu", "name": "AMD Ryzen 5 7600X", "manufacturer": "AMD",
        "model": "100-100000593WOF", "price": 220.0,
        "specs": {"socket": "AM5", "cores": 6, "threads": 12, "base_clock_ghz": 4.7, "boost_clock_ghz": 5.3,
                  "tdp_watts": 105, "max_turbo_power_watts": 142, "memory_support": ["DDR5"],
                  "max_memory_capacity_gb": 128, "integrated_graphics": True, "igpu_model": "AMD Radeon Graphics (2CU)",
                  "cooler_included": False},
        "power_connectors": ["EPS 8-pin (motherboard)"],
    },
    {
        "id": "cpu-amd-r7-7800x3d", "category": "cpu", "name": "AMD Ryzen 7 7800X3D", "manufacturer": "AMD",
        "model": "100-100000910WOF", "price": 380.0,
        "specs": {"socket": "AM5", "cores": 8, "threads": 16, "base_clock_ghz": 4.2, "boost_clock_ghz": 5.0,
                  "tdp_watts": 120, "max_turbo_power_watts": 162, "memory_support": ["DDR5"],
                  "max_memory_capacity_gb": 128, "integrated_graphics": True, "igpu_model": "AMD Radeon Graphics (2CU)",
                  "cooler_included": False},
        "power_connectors": ["EPS 8-pin (motherboard)"],
    },
    {
        "id": "cpu-amd-r5-5600", "category": "cpu", "name": "AMD Ryzen 5 5600", "manufacturer": "AMD",
        "model": "100-100000927BOX", "price": 130.0,
        "specs": {"socket": "AM4", "cores": 6, "threads": 12, "base_clock_ghz": 3.5, "boost_clock_ghz": 4.4,
                  "tdp_watts": 65, "max_turbo_power_watts": 88, "memory_support": ["DDR4"],
                  "max_memory_capacity_gb": 128, "integrated_graphics": False, "cooler_included": True},
        "power_connectors": ["EPS 8-pin (motherboard)"],
    },
    # --------------------------- MOTHERBOARDS ---------------------------
    {
        "id": "mb-asus-prime-z790-p", "category": "motherboard", "name": "ASUS Prime Z790-P", "manufacturer": "ASUS",
        "model": "PRIME Z790-P", "price": 200.0,
        "specs": {"socket": "LGA1700", "chipset": "Z790", "form_factor": "ATX", "ram_type": "DDR5",
                  "max_ram_capacity_gb": 192, "dimm_slots": 4, "pcie_x16_slots": 1, "pcie_version": "5.0",
                  "m2_slots": [{"key": "M.2 NVMe", "count": 3}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 5, "argb_headers": 2,
                  "front_panel_header": True, "usb3_headers": 2, "audio_header": True,
                  "video_outputs": ["HDMI 2.1", "DisplayPort 1.4"], "usb_ports_rear": 8},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    {
        "id": "mb-msi-pro-b760m-a", "category": "motherboard", "name": "MSI PRO B760M-A DDR4", "manufacturer": "MSI",
        "model": "PRO B760M-A DDR4", "price": 130.0,
        "specs": {"socket": "LGA1700", "chipset": "B760", "form_factor": "Micro-ATX", "ram_type": "DDR4",
                  "max_ram_capacity_gb": 128, "dimm_slots": 4, "pcie_x16_slots": 1, "pcie_version": "4.0",
                  "m2_slots": [{"key": "M.2 NVMe", "count": 2}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 3, "argb_headers": 1,
                  "front_panel_header": True, "usb3_headers": 1, "audio_header": True,
                  "video_outputs": ["HDMI 2.1", "DisplayPort 1.4"], "usb_ports_rear": 6},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    {
        "id": "mb-asus-tuf-b650-plus", "category": "motherboard", "name": "ASUS TUF Gaming B650-PLUS", "manufacturer": "ASUS",
        "model": "TUF GAMING B650-PLUS", "price": 180.0,
        "specs": {"socket": "AM5", "chipset": "B650", "form_factor": "ATX", "ram_type": "DDR5",
                  "max_ram_capacity_gb": 128, "dimm_slots": 4, "pcie_x16_slots": 1, "pcie_version": "4.0",
                  "m2_slots": [{"key": "M.2 NVMe", "count": 2}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 4, "argb_headers": 2,
                  "front_panel_header": True, "usb3_headers": 2, "audio_header": True,
                  "video_outputs": ["HDMI 2.1", "DisplayPort 1.4"], "usb_ports_rear": 8},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    {
        "id": "mb-gigabyte-b650m-ds3h", "category": "motherboard", "name": "Gigabyte B650M DS3H", "manufacturer": "Gigabyte",
        "model": "B650M DS3H", "price": 140.0,
        "specs": {"socket": "AM5", "chipset": "B650", "form_factor": "Micro-ATX", "ram_type": "DDR5",
                  "max_ram_capacity_gb": 128, "dimm_slots": 4, "pcie_x16_slots": 1, "pcie_version": "4.0",
                  "m2_slots": [{"key": "M.2 NVMe", "count": 2}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 3, "argb_headers": 1,
                  "front_panel_header": True, "usb3_headers": 1, "audio_header": True,
                  "video_outputs": ["HDMI 2.1", "DisplayPort 1.4"], "usb_ports_rear": 6},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    {
        "id": "mb-msi-b550m-pro-vdh", "category": "motherboard", "name": "MSI B550M PRO-VDH", "manufacturer": "MSI",
        "model": "B550M PRO-VDH", "price": 95.0,
        "specs": {"socket": "AM4", "chipset": "B550", "form_factor": "Micro-ATX", "ram_type": "DDR4",
                  "max_ram_capacity_gb": 128, "dimm_slots": 4, "pcie_x16_slots": 1, "pcie_version": "4.0",
                  "m2_slots": [{"key": "M.2 NVMe", "count": 1}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 3, "argb_headers": 1,
                  "front_panel_header": True, "usb3_headers": 1, "audio_header": True,
                  "video_outputs": ["HDMI 2.1"], "usb_ports_rear": 6},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    {
        "id": "mb-asus-rog-strix-b760-i", "category": "motherboard", "name": "ASUS ROG Strix B760-I Gaming WiFi", "manufacturer": "ASUS",
        "model": "ROG STRIX B760-I GAMING WIFI", "price": 210.0,
        "specs": {"socket": "LGA1700", "chipset": "B760", "form_factor": "Mini-ITX", "ram_type": "DDR5",
                  "max_ram_capacity_gb": 96, "dimm_slots": 2, "pcie_x16_slots": 1, "pcie_version": 5.0,
                  "m2_slots": [{"key": "M.2 NVMe", "count": 2}], "sata_ports": 4, "atx_power_connector": "24-pin",
                  "cpu_power_connector": "8-pin EPS", "fan_headers": 3, "argb_headers": 1,
                  "front_panel_header": True, "usb3_headers": 1, "audio_header": True,
                  "video_outputs": ["HDMI 2.1", "DisplayPort 1.4"], "usb_ports_rear": 6},
        "power_connectors": ["ATX 24-pin", "EPS 8-pin"],
    },
    # ----------------------------- RAM -----------------------------
    {
        "id": "ram-corsair-ddr5-32", "category": "ram", "name": "Corsair Vengeance 32GB (2x16GB) DDR5-6000", "manufacturer": "Corsair",
        "model": "CMK32GX5M2B6000C30", "price": 110.0,
        "specs": {"generation": "DDR5", "capacity_gb": 32, "modules": 2, "module_capacity_gb": 16, "speed_mts": 6000,
                  "voltage": 1.35, "form_factor": "DIMM (288-pin)"},
    },
    {
        "id": "ram-gskill-ddr5-16", "category": "ram", "name": "G.Skill Ripjaws S5 16GB (2x8GB) DDR5-5600", "manufacturer": "G.Skill",
        "model": "F5-5600J3036D16GX2-RS5K", "price": 60.0,
        "specs": {"generation": "DDR5", "capacity_gb": 16, "modules": 2, "module_capacity_gb": 8, "speed_mts": 5600,
                  "voltage": 1.25, "form_factor": "DIMM (288-pin)"},
    },
    {
        "id": "ram-kingston-ddr4-16", "category": "ram", "name": "Kingston FURY Beast 16GB (2x8GB) DDR4-3200", "manufacturer": "Kingston",
        "model": "KF432C16BBK2/16", "price": 45.0,
        "specs": {"generation": "DDR4", "capacity_gb": 16, "modules": 2, "module_capacity_gb": 8, "speed_mts": 3200,
                  "voltage": 1.35, "form_factor": "DIMM (288-pin)"},
    },
    {
        "id": "ram-corsair-ddr4-32", "category": "ram", "name": "Corsair Vengeance LPX 32GB (2x16GB) DDR4-3600", "manufacturer": "Corsair",
        "model": "CMK32GX4M2D3600C18", "price": 75.0,
        "specs": {"generation": "DDR4", "capacity_gb": 32, "modules": 2, "module_capacity_gb": 16, "speed_mts": 3600,
                  "voltage": 1.35, "form_factor": "DIMM (288-pin)"},
    },
    {
        "id": "ram-crucial-ddr5-16-single", "category": "ram", "name": "Crucial 16GB (1x16GB) DDR5-5600", "manufacturer": "Crucial",
        "model": "CT16G56C46U5", "price": 55.0,
        "specs": {"generation": "DDR5", "capacity_gb": 16, "modules": 1, "module_capacity_gb": 16, "speed_mts": 5600,
                  "voltage": 1.1, "form_factor": "DIMM (288-pin)"},
    },
    {
        "id": "ram-crucial-ddr4-8-single", "category": "ram", "name": "Crucial 8GB (1x8GB) DDR4-3200", "manufacturer": "Crucial",
        "model": "CT8G4DFRA32A", "price": 25.0,
        "specs": {"generation": "DDR4", "capacity_gb": 8, "modules": 1, "module_capacity_gb": 8, "speed_mts": 3200,
                  "voltage": 1.2, "form_factor": "DIMM (288-pin)"},
    },
    # ----------------------------- GPUs -----------------------------
    {
        "id": "gpu-asus-rtx4060-dual", "category": "gpu", "name": "ASUS Dual GeForce RTX 4060 OC 8GB", "manufacturer": "ASUS",
        "model": "DUAL-RTX4060-O8G", "price": 300.0,
        "specs": {"chipset": "NVIDIA GeForce RTX 4060", "vram_gb": 8, "pcie_interface": "PCIe 4.0 x8",
                  "length_mm": 227, "width_mm": 123, "slot_thickness": 2, "tdp_watts": 115,
                  "power_connectors": ["PCIe 8-pin"], "display_outputs": ["HDMI 2.1", "DisplayPort 1.4a", "DisplayPort 1.4a"]},
    },
    {
        "id": "gpu-msi-rtx4070s-slim", "category": "gpu", "name": "MSI GeForce RTX 4070 SUPER GAMING X SLIM 12GB", "manufacturer": "MSI",
        "model": "RTX 4070 SUPER GAMING X SLIM 12G", "price": 600.0,
        "specs": {"chipset": "NVIDIA GeForce RTX 4070 SUPER", "vram_gb": 12, "pcie_interface": "PCIe 4.0 x16",
                  "length_mm": 308, "width_mm": 125, "slot_thickness": 2, "tdp_watts": 220,
                  "power_connectors": ["12V-2x6"], "display_outputs": ["HDMI 2.1", "DisplayPort 1.4a", "DisplayPort 1.4a", "DisplayPort 1.4a"]},
    },
    {
        "id": "gpu-sapphire-rx7600", "category": "gpu", "name": "Sapphire PULSE Radeon RX 7600 8GB", "manufacturer": "Sapphire",
        "model": "11324-01-20G", "price": 270.0,
        "specs": {"chipset": "AMD Radeon RX 7600", "vram_gb": 8, "pcie_interface": "PCIe 4.0 x8",
                  "length_mm": 204, "width_mm": 122, "slot_thickness": 2, "tdp_watts": 165,
                  "power_connectors": ["PCIe 8-pin"], "display_outputs": ["HDMI 2.1", "DisplayPort 1.4a", "DisplayPort 1.4a"]},
    },
    {
        "id": "gpu-sapphire-rx7900xt-nitro", "category": "gpu", "name": "Sapphire NITRO+ Radeon RX 7900 XT 20GB", "manufacturer": "Sapphire",
        "model": "11324-01-40G", "price": 800.0,
        "specs": {"chipset": "AMD Radeon RX 7900 XT", "vram_gb": 20, "pcie_interface": "PCIe 4.0 x16",
                  "length_mm": 320, "width_mm": 135, "slot_thickness": 3, "tdp_watts": 315,
                  "power_connectors": ["PCIe 8-pin", "PCIe 8-pin"],
                  "display_outputs": ["HDMI 2.1", "DisplayPort 2.1", "DisplayPort 2.1"]},
    },
    {
        "id": "gpu-asus-rtx4090-strix", "category": "gpu", "name": "ASUS ROG Strix GeForce RTX 4090 OC 24GB", "manufacturer": "ASUS",
        "model": "ROG-STRIX-RTX4090-O24G-GAMING", "price": 1800.0,
        "specs": {"chipset": "NVIDIA GeForce RTX 4090", "vram_gb": 24, "pcie_interface": "PCIe 4.0 x16",
                  "length_mm": 358, "width_mm": 149, "slot_thickness": 3.5, "tdp_watts": 450,
                  "power_connectors": ["12V-2x6"], "display_outputs": ["HDMI 2.1", "DisplayPort 1.4a", "DisplayPort 1.4a", "DisplayPort 1.4a"]},
    },
    # ---------------------------- COOLERS ----------------------------
    {
        "id": "cooler-intel-stock", "category": "cooler", "name": "Intel Laminar RM1 Stock Cooler", "manufacturer": "Intel",
        "model": "Laminar RM1", "price": 0.0,
        "specs": {"type": "air", "height_mm": 47, "socket_support": ["LGA1700"], "tdp_capacity_watts": 65, "fans": 1, "has_pump": False},
    },
    {
        "id": "cooler-deepcool-ak400", "category": "cooler", "name": "DeepCool AK400", "manufacturer": "DeepCool",
        "model": "R-AK400-BKNNMN-G-1", "price": 35.0,
        "specs": {"type": "air", "height_mm": 155, "socket_support": ["LGA1700", "AM4", "AM5"], "tdp_capacity_watts": 220, "fans": 1, "has_pump": False},
    },
    {
        "id": "cooler-nzxt-kraken-240", "category": "cooler", "name": "NZXT Kraken 240 AIO Liquid Cooler", "manufacturer": "NZXT",
        "model": "RL-KN240-B1", "price": 140.0,
        "specs": {"type": "liquid", "radiator_size_mm": 240, "height_mm": 55, "socket_support": ["LGA1700", "AM4", "AM5"],
                  "tdp_capacity_watts": 250, "fans": 2, "has_pump": True},
    },
    {
        "id": "cooler-noctua-nh-l9i", "category": "cooler", "name": "Noctua NH-L9i-17xx Low-Profile Cooler", "manufacturer": "Noctua",
        "model": "NH-L9i-17xx", "price": 50.0,
        "specs": {"type": "air", "height_mm": 37, "socket_support": ["LGA1700"], "tdp_capacity_watts": 65, "fans": 1, "has_pump": False},
    },
    {
        "id": "cooler-cm-hyper-212", "category": "cooler", "name": "Cooler Master Hyper 212 Black Edition", "manufacturer": "Cooler Master",
        "model": "RR-212S-20PK-R1", "price": 40.0,
        "specs": {"type": "air", "height_mm": 159, "socket_support": ["LGA1700", "AM4", "AM5"], "tdp_capacity_watts": 180, "fans": 1, "has_pump": False},
    },
    # ----------------------------- PSUs -----------------------------
    {
        "id": "psu-evga-500-br", "category": "psu", "name": "EVGA 500 BR 500W 80+ Bronze", "manufacturer": "EVGA",
        "model": "100-BR-0500-K1", "price": 55.0,
        "specs": {"wattage": 500, "efficiency": "80+ Bronze", "form_factor": "ATX", "modular": "Non-modular",
                  "connectors": {"atx24": 1, "eps8": 1, "pcie8": 2, "sata_power": 4, "molex": 2, "12v2x6": 0}},
    },
    {
        "id": "psu-corsair-rm750e", "category": "psu", "name": "Corsair RM750e 750W 80+ Gold", "manufacturer": "Corsair",
        "model": "CP-9020262-NA", "price": 100.0,
        "specs": {"wattage": 750, "efficiency": "80+ Gold", "form_factor": "ATX", "modular": "Fully modular",
                  "connectors": {"atx24": 1, "eps8": 2, "pcie8": 4, "sata_power": 6, "molex": 2, "12v2x6": 1}},
    },
    {
        "id": "psu-seasonic-gx850", "category": "psu", "name": "Seasonic FOCUS GX-850 850W 80+ Gold", "manufacturer": "Seasonic",
        "model": "FOCUS-GX-850", "price": 140.0,
        "specs": {"wattage": 850, "efficiency": "80+ Gold", "form_factor": "ATX", "modular": "Fully modular",
                  "connectors": {"atx24": 1, "eps8": 2, "pcie8": 4, "sata_power": 6, "molex": 2, "12v2x6": 1}},
    },
    {
        "id": "psu-cm-v550-sfx", "category": "psu", "name": "Cooler Master V550 SFX Gold 550W", "manufacturer": "Cooler Master",
        "model": "V550 SFX GOLD", "price": 110.0,
        "specs": {"wattage": 550, "efficiency": "80+ Gold", "form_factor": "SFX", "modular": "Fully modular",
                  "connectors": {"atx24": 1, "eps8": 1, "pcie8": 2, "sata_power": 4, "molex": 1, "12v2x6": 0}},
    },
    {
        "id": "psu-tt-smart-400", "category": "psu", "name": "Thermaltake Smart 400W 80+ White", "manufacturer": "Thermaltake",
        "model": "PS-SPD-0400NPCWUS-W", "price": 35.0,
        "specs": {"wattage": 400, "efficiency": "80+ White", "form_factor": "ATX", "modular": "Non-modular",
                  "connectors": {"atx24": 1, "eps8": 1, "pcie8": 1, "sata_power": 3, "molex": 1, "12v2x6": 0}},
    },
    # ---------------------------- STORAGE ----------------------------
    {
        "id": "storage-samsung-990-1tb", "category": "storage", "name": "Samsung 990 EVO 1TB NVMe M.2 SSD", "manufacturer": "Samsung",
        "model": "MZ-V9E1T0B/AM", "price": 90.0,
        "specs": {"interface": "M.2 NVMe", "capacity_gb": 1000, "form_factor": "M.2 2280", "power_watts": 6, "bootable": True},
    },
    {
        "id": "storage-crucial-p3-500", "category": "storage", "name": "Crucial P3 500GB NVMe M.2 SSD", "manufacturer": "Crucial",
        "model": "CT500P3SSD8", "price": 40.0,
        "specs": {"interface": "M.2 NVMe", "capacity_gb": 500, "form_factor": "M.2 2280", "power_watts": 5, "bootable": True},
    },
    {
        "id": "storage-wd-blue-sa510-m2", "category": "storage", "name": "WD Blue SA510 1TB M.2 SATA SSD", "manufacturer": "Western Digital",
        "model": "WDS100T3B0B", "price": 70.0,
        "specs": {"interface": "M.2 SATA", "capacity_gb": 1000, "form_factor": "M.2 2280", "power_watts": 4, "bootable": True,
                  "notes": "M.2 SATA drives require a motherboard M.2 slot that supports SATA signalling."},
    },
    {
        "id": "storage-crucial-bx500-1tb", "category": "storage", "name": "Crucial BX500 1TB SATA SSD (2.5-inch)", "manufacturer": "Crucial",
        "model": "CT1000BX500SSD1", "price": 60.0,
        "specs": {"interface": "SATA", "capacity_gb": 1000, "form_factor": "2.5-inch", "power_watts": 5, "bootable": True,
                  "needs": ["sata_data", "sata_power"]},
    },
    {
        "id": "storage-seagate-hdd-2tb", "category": "storage", "name": "Seagate Barracuda 2TB HDD (3.5-inch)", "manufacturer": "Seagate",
        "model": "ST2000DM008", "price": 55.0,
        "specs": {"interface": "SATA", "capacity_gb": 2000, "form_factor": "3.5-inch", "power_watts": 9, "bootable": True,
                  "needs": ["sata_data", "sata_power"]},
    },
    # ----------------------------- FANS -----------------------------
    {
        "id": "fan-arctic-p12", "category": "fan", "name": "Arctic P12 PWM 120mm Case Fan", "manufacturer": "Arctic",
        "model": "ACFAN00120A", "price": 10.0,
        "specs": {"size_mm": 120, "power_watts": 2.5, "airflow_cfm": 56.3, "connector": "4-pin PWM"},
    },
    {
        "id": "fan-noctua-nf-a14", "category": "fan", "name": "Noctua NF-A14 PWM 140mm Case Fan", "manufacturer": "Noctua",
        "model": "NF-A14 PWM", "price": 25.0,
        "specs": {"size_mm": 140, "power_watts": 3.0, "airflow_cfm": 82.5, "connector": "4-pin PWM"},
    },
    # --------------------------- THERMAL PASTE ---------------------------
    {
        "id": "paste-arctic-mx6", "category": "thermal_paste", "name": "Arctic MX-6 Thermal Paste", "manufacturer": "Arctic",
        "model": "ACTCP00080A", "price": 8.0,
        "specs": {"quantity_g": 4, "application": "CPU heat spreader"},
    },
    # ----------------------------- CABLES -----------------------------
    {"id": "cable-atx24", "category": "cable", "name": "24-pin ATX Motherboard Power Cable", "manufacturer": "PSU bundle", "model": "ATX 24-pin", "price": 0.0, "specs": {"cable_type": "atx24", "length_cm": 60}},
    {"id": "cable-eps8", "category": "cable", "name": "8-pin EPS CPU Power Cable", "manufacturer": "PSU bundle", "model": "EPS 8-pin", "price": 0.0, "specs": {"cable_type": "eps8", "length_cm": 65}},
    {"id": "cable-pcie8", "category": "cable", "name": "PCIe 8-pin GPU Power Cable", "manufacturer": "PSU bundle", "model": "PCIe 8-pin", "price": 0.0, "specs": {"cable_type": "pcie8", "length_cm": 60}},
    {"id": "cable-12v2x6", "category": "cable", "name": "12V-2x6 (12VHPWR) GPU Power Cable", "manufacturer": "PSU bundle", "model": "12V-2x6", "price": 0.0, "specs": {"cable_type": "12v2x6", "length_cm": 65}},
    {"id": "cable-sata-power", "category": "cable", "name": "SATA Power Cable", "manufacturer": "PSU bundle", "model": "SATA power", "price": 0.0, "specs": {"cable_type": "sata_power", "length_cm": 50}},
    {"id": "cable-sata-data", "category": "cable", "name": "SATA Data Cable", "manufacturer": "Motherboard bundle", "model": "SATA 6Gb/s", "price": 0.0, "specs": {"cable_type": "sata_data", "length_cm": 45}},
    {"id": "cable-fp-power", "category": "cable", "name": "Front Panel Power Switch Cable", "manufacturer": "Case bundle", "model": "PWR_SW", "price": 0.0, "specs": {"cable_type": "fp_power", "length_cm": 50}},
    {"id": "cable-fp-reset", "category": "cable", "name": "Front Panel Reset Switch Cable", "manufacturer": "Case bundle", "model": "RESET_SW", "price": 0.0, "specs": {"cable_type": "fp_reset", "length_cm": 50}},
    {"id": "cable-fp-power-led", "category": "cable", "name": "Front Panel Power LED Cable", "manufacturer": "Case bundle", "model": "PWR_LED", "price": 0.0, "specs": {"cable_type": "fp_power_led", "length_cm": 50}},
    {"id": "cable-fp-hdd-led", "category": "cable", "name": "Front Panel Storage Activity LED Cable", "manufacturer": "Case bundle", "model": "HDD_LED", "price": 0.0, "specs": {"cable_type": "fp_hdd_led", "length_cm": 50}},
    {"id": "cable-cpu-fan", "category": "cable", "name": "CPU Fan Connector Cable", "manufacturer": "Cooler bundle", "model": "CPU_FAN 4-pin", "price": 0.0, "specs": {"cable_type": "cpu_fan", "length_cm": 25}},
    {"id": "cable-pump", "category": "cable", "name": "AIO Pump Header Cable", "manufacturer": "Cooler bundle", "model": "PUMP 4-pin", "price": 0.0, "specs": {"cable_type": "pump", "length_cm": 30}},
    {"id": "cable-case-fan", "category": "cable", "name": "Case Fan Connector Cable", "manufacturer": "Fan bundle", "model": "CHA_FAN 4-pin", "price": 0.0, "specs": {"cable_type": "case_fan", "length_cm": 40}},
    {"id": "cable-usb3", "category": "cable", "name": "Front Panel USB 3.0 Header Cable", "manufacturer": "Case bundle", "model": "USB 3.0 20-pin", "price": 0.0, "specs": {"cable_type": "front_usb", "length_cm": 55}},
    {"id": "cable-hdaudio", "category": "cable", "name": "Front Panel HD Audio Cable", "manufacturer": "Case bundle", "model": "HD_AUDIO", "price": 0.0, "specs": {"cable_type": "front_audio", "length_cm": 55}},
    {"id": "cable-hdmi", "category": "cable", "name": "HDMI Display Cable", "manufacturer": "Generic", "model": "HDMI 2.1", "price": 8.0, "specs": {"cable_type": "hdmi", "length_cm": 180}},
    {"id": "cable-displayport", "category": "cable", "name": "DisplayPort Cable", "manufacturer": "Generic", "model": "DisplayPort 1.4", "price": 10.0, "specs": {"cable_type": "displayport", "length_cm": 180}},
    {"id": "cable-usb", "category": "cable", "name": "USB Type-A Peripheral Cable", "manufacturer": "Generic", "model": "USB 2.0/3.0", "price": 0.0, "specs": {"cable_type": "usb", "length_cm": 150}},
    {"id": "cable-audio-35mm", "category": "cable", "name": "3.5mm Audio Cable", "manufacturer": "Generic", "model": "3.5mm TRS", "price": 0.0, "specs": {"cable_type": "audio_35mm", "length_cm": 120}},
    {"id": "cable-ethernet", "category": "cable", "name": "Cat 6 Ethernet Cable", "manufacturer": "Generic", "model": "Cat 6", "price": 5.0, "specs": {"cable_type": "ethernet", "length_cm": 200}},
    # --------------------------- PERIPHERALS ---------------------------
    {
        "id": "monitor-lg-27gp850", "category": "monitor", "name": "LG UltraGear 27GP850 27-inch 1440p 165Hz", "manufacturer": "LG",
        "model": "27GP850-B", "price": 300.0,
        "specs": {"size_inch": 27, "resolution": "2560x1440", "refresh_hz": 165, "panel": "Nano IPS",
                  "inputs": ["HDMI", "DisplayPort"], "power_watts": 25},
    },
    {
        "id": "monitor-samsung-s8-4k", "category": "monitor", "name": "Samsung ViewFinity S8 27-inch 4K", "manufacturer": "Samsung",
        "model": "LS27B800", "price": 500.0,
        "specs": {"size_inch": 27, "resolution": "3840x2160", "refresh_hz": 60, "panel": "IPS",
                  "inputs": ["HDMI", "DisplayPort", "USB-C"], "power_watts": 30},
    },
    {
        "id": "keyboard-logitech-k120", "category": "keyboard", "name": "Logitech K120 USB Keyboard", "manufacturer": "Logitech",
        "model": "920-002478", "price": 15.0, "specs": {"interface": "USB", "wireless": False, "power_watts": 0.5},
    },
    {
        "id": "keyboard-logitech-mx-keys", "category": "keyboard", "name": "Logitech MX Keys Wireless Keyboard", "manufacturer": "Logitech",
        "model": "920-009295", "price": 100.0, "specs": {"interface": "USB wireless receiver", "wireless": True, "power_watts": 0.5},
    },
    {
        "id": "mouse-logitech-m90", "category": "mouse", "name": "Logitech M90 Wired Mouse", "manufacturer": "Logitech",
        "model": "910-001793", "price": 10.0, "specs": {"interface": "USB", "wireless": False, "power_watts": 0.5},
    },
    {
        "id": "mouse-logitech-m185", "category": "mouse", "name": "Logitech M185 Wireless Mouse", "manufacturer": "Logitech",
        "model": "910-002225", "price": 25.0, "specs": {"interface": "USB wireless receiver", "wireless": True, "power_watts": 0.5},
    },
    {
        "id": "speaker-creative-pebble", "category": "speaker", "name": "Creative Pebble USB-C Speakers", "manufacturer": "Creative",
        "model": "MF1695", "price": 25.0, "specs": {"interface": "USB-C power + 3.5mm audio", "power_watts": 2.5},
    },
    {
        "id": "headset-hyperx-cloud2", "category": "speaker", "name": "HyperX Cloud II Headset", "manufacturer": "HyperX",
        "model": "KHX-HSCP-RD", "price": 80.0, "specs": {"interface": "3.5mm audio (USB sound card included)", "power_watts": 1.0},
    },
    {
        "id": "network-cat6", "category": "network", "name": "Cat 6 Ethernet Network Cable 2m", "manufacturer": "Generic",
        "model": "Cat 6 UTP", "price": 5.0, "specs": {"interface": "RJ-45 Ethernet", "length_cm": 200},
    },
    {
        "id": "network-wifi-antenna", "category": "network", "name": "Wi-Fi 6 Antenna Kit", "manufacturer": "Generic",
        "model": "SMA antenna", "price": 15.0, "specs": {"interface": "SMA (requires motherboard Wi-Fi)", "notes": "Motherboards in the library do not include a Wi-Fi module."},
    },
    {
        "id": "usb-storage-sandisk", "category": "usb_storage", "name": "SanDisk Ultra 32GB USB Drive", "manufacturer": "SanDisk",
        "model": "SDCZ48-032G", "price": 10.0, "specs": {"interface": "USB 3.0", "capacity_gb": 32},
    },
]

CATEGORY_LABELS: dict[str, str] = {
    "case": "Cases", "cpu": "CPUs", "motherboard": "Motherboards", "ram": "Memory", "gpu": "Graphics Cards",
    "cooler": "CPU Coolers", "psu": "Power Supplies", "storage": "Storage", "fan": "Case Fans",
    "thermal_paste": "Thermal Paste", "cable": "Cables", "monitor": "Monitors", "keyboard": "Keyboards",
    "mouse": "Mice", "speaker": "Speakers & Headsets", "network": "Networking", "usb_storage": "USB Storage",
}

# ---------------------------------------------------------------------------
# Cable definitions
# ---------------------------------------------------------------------------
# Each cable has two ends described by (port_type, port_group). A connection is
# valid when one end matches the "a" port and the other matches the "b" port on
# installed components that actually expose those ports.

CABLES: dict[str, dict] = {
    "atx24": {"label": "24-pin ATX motherboard power", "a": "atx24", "b": "atx24", "internal": True, "required": True,
              "category": "power", "description": "Main motherboard power from the PSU."},
    "eps8": {"label": "8-pin EPS CPU power", "a": "eps8", "b": "eps8", "internal": True, "required": True,
             "category": "power", "description": "Dedicated CPU power rail from the PSU to the motherboard."},
    "pcie8": {"label": "PCIe 8-pin GPU power", "a": "pcie8", "b": "pcie8", "internal": True, "required": False,
              "category": "power", "description": "Auxiliary power for a graphics card."},
    "12v2x6": {"label": "12V-2x6 GPU power", "a": "12v2x6", "b": "12v2x6", "internal": True, "required": False,
               "category": "power", "description": "High-current 12V-2x6 connector used by modern high-end GPUs."},
    "sata_power": {"label": "SATA power", "a": "sata_power", "b": "sata_power", "internal": True, "required": False,
                   "category": "power", "description": "Power for 2.5-inch and 3.5-inch SATA drives."},
    "sata_data": {"label": "SATA data", "a": "sata_data", "b": "sata_data", "internal": True, "required": False,
                  "category": "data", "description": "Data cable between a SATA drive and the motherboard."},
    "fp_power": {"label": "Front panel power switch", "a": "front_panel", "b": "front_panel", "internal": True, "required": True,
                 "category": "front_panel", "description": "Connects the case power button to the motherboard."},
    "fp_reset": {"label": "Front panel reset switch", "a": "front_panel", "b": "front_panel", "internal": True, "required": False,
                 "category": "front_panel", "description": "Connects the case reset button."},
    "fp_power_led": {"label": "Front panel power LED", "a": "front_panel", "b": "front_panel", "internal": True, "required": False,
                     "category": "front_panel", "description": "Powers the case power indicator LED."},
    "fp_hdd_led": {"label": "Front panel storage LED", "a": "front_panel", "b": "front_panel", "internal": True, "required": False,
                   "category": "front_panel", "description": "Powers the drive activity LED."},
    "cpu_fan": {"label": "CPU fan connector", "a": "cooler_fan", "b": "cpu_fan", "internal": True, "required": True,
                "category": "cooling", "description": "Runs the CPU air cooler fan."},
    "pump": {"label": "AIO pump connector", "a": "pump", "b": "fan_header", "internal": True, "required": True,
             "category": "cooling", "description": "Powers and controls the liquid cooler pump."},
    "case_fan": {"label": "Case fan connector", "a": "fan", "b": "fan_header", "internal": True, "required": False,
                 "category": "cooling", "description": "Connects a case fan to a motherboard fan header."},
    "front_usb": {"label": "Front USB 3.0 header", "a": "front_usb", "b": "usb3", "internal": True, "required": False,
                  "category": "front_panel", "description": "Enables the case front USB ports."},
    "front_audio": {"label": "Front HD audio header", "a": "front_audio", "b": "audio_header", "internal": True, "required": False,
                    "category": "front_panel", "description": "Enables the case front headphone and microphone jacks."},
    "hdmi": {"label": "HDMI display cable", "a": "display_out_hdmi", "b": "display_in_hdmi", "internal": False, "required": False,
             "category": "display", "description": "Carries video and audio to the monitor."},
    "displayport": {"label": "DisplayPort cable", "a": "display_out_dp", "b": "display_in_dp", "internal": False, "required": False,
                    "category": "display", "description": "Carries video and audio to the monitor."},
    "usb": {"label": "USB peripheral cable", "a": "usb_device", "b": "usb_host", "internal": False, "required": False,
            "category": "peripheral", "description": "Connects a keyboard, mouse or USB device."},
    "audio_35mm": {"label": "3.5mm audio cable", "a": "audio_out_35mm", "b": "audio_in_35mm", "internal": False, "required": False,
                   "category": "peripheral", "description": "Connects speakers or a headset to the motherboard audio jack."},
    "ethernet": {"label": "Ethernet cable", "a": "ethernet", "b": "ethernet", "internal": False, "required": False,
                 "category": "peripheral", "description": "Wired network connection."},
}

# ---------------------------------------------------------------------------
# Lessons (Learning Centre)
# ---------------------------------------------------------------------------

LESSONS: list[dict] = [
    {
        "id": "lesson-01", "order_index": 1, "title": "Introduction to Computer Hardware",
        "summary": "What is inside a desktop computer and how the parts work together.",
        "content": {
            "sections": [
                {"heading": "The core components", "body": "A desktop computer is built from a small set of subsystems: the CPU executes instructions, the motherboard connects everything, RAM holds active data, storage keeps data permanently, the GPU renders graphics, the PSU supplies power and the case plus cooling keep everything safe and stable."},
                {"heading": "How a build starts", "body": "A build begins with the case and motherboard. The form factor of the motherboard (Mini-ITX, Micro-ATX, ATX, E-ATX) must fit the case, and every other component connects either to the motherboard, the power supply or the case."},
                {"heading": "Signal and power", "body": "Every internal device needs at least a data connection (PCIe, SATA, M.2, USB header) and usually a power connection (24-pin ATX, EPS, PCIe, SATA power). A computer will not start if the power path or a critical signal path is incomplete."},
            ],
            "key_terms": [{"term": "Form factor", "definition": "The standardised physical size and mounting layout of a component."},
                          {"term": "TDP", "definition": "Thermal Design Power: the heat a component is rated to dissipate under load."}],
        },
        "quiz": [
            {"question": "Which component acts as the central connection point for most internal devices?", "options": ["Power supply", "Motherboard", "Case fan", "Monitor"], "answer": 1},
            {"question": "What does TDP describe?", "options": ["Storage capacity", "Rated heat output for cooling design", "Memory speed", "Monitor refresh rate"], "answer": 1},
            {"question": "Which connector supplies the main motherboard power?", "options": ["8-pin EPS", "24-pin ATX", "SATA power", "12V-2x6"], "answer": 1},
        ],
    },
    {
        "id": "lesson-02", "order_index": 2, "title": "Computer Case Types",
        "summary": "Mini-ITX, Micro-ATX, ATX and E-ATX cases and the clearance limits that matter.",
        "content": {
            "sections": [
                {"heading": "Sizes", "body": "Cases are classified by the largest motherboard they accept. A Mini-ITX case is compact and often needs an SFX power supply, while an E-ATX tower accepts every common board size and usually has generous GPU and cooler clearance."},
                {"heading": "Clearance", "body": "Two measurements decide whether parts physically fit: maximum graphics card length and maximum CPU cooler height. A long graphics card can collide with the drive cage or front fans, and a tall air cooler can prevent the side panel from closing."},
                {"heading": "Airflow", "body": "A good case supports intake fans at the front and exhaust fans at the rear or top. Radiator support determines whether an AIO liquid cooler can be mounted."},
            ],
            "key_terms": [{"term": "GPU clearance", "definition": "Maximum graphics card length the case can accommodate."},
                          {"term": "Radiator support", "definition": "Radiator sizes that can be mounted in the case."}],
        },
        "quiz": [
            {"question": "Which power supply form factor does a compact Mini-ITX case commonly require?", "options": ["ATX", "SFX", "TFX", "Redundant"], "answer": 1},
            {"question": "A graphics card longer than the case's maximum GPU length will:", "options": ["Fit if the side panel is open", "Physically collide with the chassis", "Work at lower performance", "Need a bigger monitor"], "answer": 1},
        ],
    },
    {
        "id": "lesson-03", "order_index": 3, "title": "Motherboards",
        "summary": "Sockets, chipsets, memory generation, expansion slots and headers.",
        "content": {
            "sections": [
                {"heading": "Socket and chipset", "body": "The CPU socket must match the processor exactly (for example LGA1700 for Intel 12th–14th generation or AM5 for AMD Ryzen 7000 and newer). The chipset determines which CPU generations are supported and which features are available."},
                {"heading": "Memory", "body": "A motherboard supports one memory generation: DDR4 or DDR5. The memory type, maximum capacity and the number of DIMM slots limit which RAM kits can be installed."},
                {"heading": "Headers", "body": "Headers connect the power supply, CPU cooler, case fans, front panel buttons and front USB/audio ports. Running out of fan headers means you need a splitter or fewer fans."},
            ],
            "key_terms": [{"term": "Chipset", "definition": "The controller that manages communication between the CPU and peripherals."},
                          {"term": "DIMM slot", "definition": "A memory module socket on the motherboard."}],
        },
        "quiz": [
            {"question": "Can an AM5 CPU be installed in an LGA1700 motherboard?", "options": ["Yes, with an adapter", "No, the sockets are physically different", "Only in ATX boards", "Only with DDR4 memory"], "answer": 1},
            {"question": "DDR4 memory in a DDR5 motherboard will:", "options": ["Work at half speed", "Not fit or not be recognised", "Work with a BIOS update", "Require a second module"], "answer": 1},
        ],
    },
    {
        "id": "lesson-04", "order_index": 4, "title": "CPU Architecture and Installation",
        "summary": "Cores, threads, clocks, integrated graphics and correct CPU seating.",
        "content": {
            "sections": [
                {"heading": "What matters", "body": "Core count and clock speed determine how quickly work gets done. Integrated graphics (iGPU) lets the system output video without a dedicated graphics card."},
                {"heading": "Orientation", "body": "CPUs only fit one way. Intel LGA processors have alignment notches and a retention frame, AMD AM5 processors have a golden triangle that must line up with the corner marker on the socket. Never force a CPU into a socket."},
                {"heading": "Power and cooling", "body": "The motherboard feeds the CPU through the 8-pin EPS connector. The cooler must support the CPU socket and be rated for at least the CPU's heat output."},
            ],
            "key_terms": [{"term": "Integrated graphics", "definition": "Graphics processing built into the CPU."},
                          {"term": "Socket", "definition": "The physical and electrical interface between CPU and motherboard."}],
        },
        "quiz": [
            {"question": "What must be aligned when seating a CPU?", "options": ["The fan header", "The socket keying/notches and corner marker", "The PCIe latch", "The SATA port"], "answer": 1},
            {"question": "Which connector delivers CPU power from the PSU?", "options": ["SATA power", "8-pin EPS", "24-pin ATX", "USB header"], "answer": 1},
        ],
    },
    {
        "id": "lesson-05", "order_index": 5, "title": "Memory (RAM)",
        "summary": "DDR4 vs DDR5, capacity, channels and slot population rules.",
        "content": {
            "sections": [
                {"heading": "Generations", "body": "DDR4 and DDR5 are not interchangeable: the notch position and voltage differ, and motherboards support only one generation."},
                {"heading": "Channels", "body": "Installing memory in pairs across matched channels enables dual-channel mode and roughly doubles memory bandwidth. Many boards prefer slots A2 and B2 for two modules."},
                {"heading": "Notch alignment", "body": "A DIMM only fits one way because of the off-centre notch. Line up the notch with the slot key and press both ends until the latches click."},
            ],
            "key_terms": [{"term": "Dual channel", "definition": "Using two memory channels in parallel for higher bandwidth."},
                          {"term": "DIMM", "definition": "Dual In-line Memory Module: a desktop RAM stick."}],
        },
        "quiz": [
            {"question": "Why does a RAM stick only fit one way?", "options": ["The colour coding", "The off-centre notch in the edge connector", "The heat spreader", "The DIMM latch"], "answer": 1},
            {"question": "Installing two identical modules across two channels enables:", "options": ["Triple channel", "Dual channel", "ECC mode", "Overclocking"], "answer": 1},
        ],
    },
    {
        "id": "lesson-06", "order_index": 6, "title": "Graphics Cards (GPUs)",
        "summary": "PCIe slots, VRAM, card length, power connectors and display outputs.",
        "content": {
            "sections": [
                {"heading": "Installing a GPU", "body": "The card goes into the primary PCIe x16 slot closest to the CPU, then the slot retention latch clicks. The card's rear bracket is screwed to the case."},
                {"heading": "Power", "body": "Cards above roughly 75W need extra power. Most use one or two PCIe 8-pin cables; newer high-end cards use the 12V-2x6 connector. The PSU must supply the right connector type."},
                {"heading": "Clearance", "body": "Check card length against the case limit and card thickness against available expansion slots. A card that is too long physically cannot be installed."},
            ],
            "key_terms": [{"term": "PCIe x16", "definition": "The high-bandwidth expansion slot used by graphics cards."},
                          {"term": "12V-2x6", "definition": "A 12-pin high-power connector rated for up to 600W."}],
        },
        "quiz": [
            {"question": "Which slot is normally used for a single graphics card?", "options": ["The M.2 slot", "The PCIe x16 slot closest to the CPU", "A SATA port", "A DIMM slot"], "answer": 1},
            {"question": "A GPU with a 12V-2x6 connector needs:", "options": ["Any free fan header", "A PSU that provides a 12V-2x6 cable", "A second monitor", "An extra RAM stick"], "answer": 1},
        ],
    },
    {
        "id": "lesson-07", "order_index": 7, "title": "Storage Devices",
        "summary": "NVMe, SATA SSDs and hard drives, and the cables each one needs.",
        "content": {
            "sections": [
                {"heading": "M.2 drives", "body": "M.2 drives mount directly on the motherboard and take power from the M.2 slot. NVMe drives use PCIe lanes and are far faster than SATA. Some M.2 drives use SATA signalling and require a slot that supports M.2 SATA — many modern boards only support NVMe."},
                {"heading": "SATA drives", "body": "2.5-inch SSDs and 3.5-inch hard drives need two cables: a SATA data cable to the motherboard and a SATA power cable from the PSU."},
                {"heading": "Boot", "body": "A system without any storage still passes POST but reports 'No bootable device' and cannot load an operating system."},
            ],
            "key_terms": [{"term": "NVMe", "definition": "A protocol for fast SSDs over PCIe."},
                          {"term": "M.2 SATA", "definition": "An M.2 drive that uses the older SATA protocol."}],
        },
        "quiz": [
            {"question": "Which cable is NOT needed for an M.2 NVMe drive?", "options": ["None - it mounts on the motherboard", "SATA data", "PCIe power", "USB header"], "answer": 0},
            {"question": "A SATA hard drive requires:", "options": ["Only a SATA data cable", "SATA data and SATA power", "A PCIe 8-pin cable", "A fan header"], "answer": 1},
        ],
    },
    {
        "id": "lesson-08", "order_index": 8, "title": "Power Supplies",
        "summary": "Wattage, efficiency ratings, form factors and connector budgets.",
        "content": {
            "sections": [
                {"heading": "Sizing a PSU", "body": "Add up the CPU and GPU power draw plus about 60–80W for the motherboard, memory, drives and fans, then leave 20–30% headroom for efficiency and transient spikes. A PSU that is merely equal to the GPU's TDP is not enough."},
                {"heading": "Connectors", "body": "Check connector counts: one 24-pin, one or two EPS 8-pin, enough PCIe 8-pin or 12V-2x6 cables for the GPU, and enough SATA power connectors for the drives."},
                {"heading": "Form factor", "body": "ATX power supplies fit most cases; compact Mini-ITX cases often accept only SFX or SFX-L units."},
            ],
            "key_terms": [{"term": "80+ rating", "definition": "An efficiency certification (White, Bronze, Gold, Platinum, Titanium)."},
                          {"term": "Headroom", "definition": "Extra capacity above the estimated peak load."}],
        },
        "quiz": [
            {"question": "Which connector powers the motherboard main rail?", "options": ["EPS 8-pin", "24-pin ATX", "PCIe 8-pin", "SATA power"], "answer": 1},
            {"question": "A good PSU sizing rule is to:", "options": ["Match the GPU TDP exactly", "Leave 20–30% headroom above peak load", "Choose the cheapest unit", "Ignore storage and fans"], "answer": 1},
        ],
    },
    {
        "id": "lesson-09", "order_index": 9, "title": "Cooling Systems",
        "summary": "Air coolers, AIO liquid coolers, thermal paste and airflow.",
        "content": {
            "sections": [
                {"heading": "Air vs liquid", "body": "Air coolers use a heatsink and fan; they are simple and reliable. AIO liquid coolers move heat to a radiator with a pump and are useful when case space or clearance is tight."},
                {"heading": "Thermal paste", "body": "Thermal paste fills microscopic gaps between the CPU heat spreader and the cooler base. Apply a small pea-sized dot in the centre."},
                {"heading": "Airflow", "body": "Front and bottom fans usually intake cool air; rear and top fans exhaust hot air. Without enough case fans, hot air recirculates and temperatures rise."},
            ],
            "key_terms": [{"term": "AIO", "definition": "All-In-One liquid cooler with a sealed loop, pump and radiator."},
                          {"term": "Thermal paste", "definition": "A thermally conductive compound for the CPU-cooler interface."}],
        },
        "quiz": [
            {"question": "What must the CPU cooler's socket support list include?", "options": ["The case form factor", "The CPU socket type", "The RAM generation", "The GPU length"], "answer": 1},
            {"question": "An AIO liquid cooler needs which extra connection?", "options": ["SATA data", "Pump power header", "PCIe 8-pin", "Front panel LED"], "answer": 1},
        ],
    },
    {
        "id": "lesson-10", "order_index": 10, "title": "Computer Cables and Connectors",
        "summary": "Every internal cable, what it carries and where it goes.",
        "content": {
            "sections": [
                {"heading": "Power cables", "body": "24-pin ATX to the motherboard, 8-pin EPS to the CPU power header, PCIe 8-pin or 12V-2x6 to the GPU, and SATA power to SATA drives."},
                {"heading": "Data cables", "body": "SATA data connects drives to the motherboard. M.2 drives need no cable. Front USB and HD audio cables connect case ports to motherboard headers."},
                {"heading": "Front panel", "body": "The power switch (PWR_SW), reset switch (RESET_SW), power LED and drive LED connect to the front panel header. Without PWR_SW the case power button will not start the system."},
            ],
            "key_terms": [{"term": "EPS", "definition": "The 8-pin CPU power connector."},
                          {"term": "PWR_SW", "definition": "The front panel power button pins."}],
        },
        "quiz": [
            {"question": "Which cable lets the case power button start the computer?", "options": ["SATA data", "Front panel power switch", "USB 3.0 header", "PCIe 8-pin"], "answer": 1},
            {"question": "The 8-pin EPS cable connects the PSU to:", "options": ["The graphics card", "The CPU power header on the motherboard", "A SATA drive", "The front panel"], "answer": 1},
        ],
    },
    {
        "id": "lesson-11", "order_index": 11, "title": "BIOS, UEFI and POST",
        "summary": "What happens between pressing power and loading the operating system.",
        "content": {
            "sections": [
                {"heading": "POST", "body": "The Power-On Self-Test checks that the CPU, memory, graphics and storage are present and functional. Faults produce beep codes, debug LEDs or on-screen messages."},
                {"heading": "BIOS/UEFI", "body": "The firmware initialises hardware and hands control to a bootloader. The setup screen shows CPU, memory, storage, fan speeds and temperature estimates."},
                {"heading": "Boot order", "body": "If no bootable storage device is found, POST may still succeed but the system will report 'No bootable device'."},
            ],
            "key_terms": [{"term": "POST", "definition": "Power-On Self-Test performed by firmware at startup."},
                          {"term": "UEFI", "definition": "Modern firmware interface replacing legacy BIOS."}],
        },
        "quiz": [
            {"question": "POST stands for:", "options": ["Power-On Self-Test", "Primary Operating System Test", "Processor Output Signal Timing", "Power Output Stabilisation Test"], "answer": 0},
            {"question": "A PC with no storage installed will usually:", "options": ["Fail POST immediately", "Pass POST but report no bootable device", "Boot from the BIOS", "Not power on at all"], "answer": 1},
        ],
    },
    {
        "id": "lesson-12", "order_index": 12, "title": "Hardware Compatibility",
        "summary": "The checklist professionals run before buying or installing parts.",
        "content": {
            "sections": [
                {"heading": "The compatibility checklist", "body": "Check: CPU socket vs motherboard socket; RAM generation vs motherboard; motherboard form factor vs case; GPU length and thickness vs case; cooler socket support and height vs case; PSU form factor, wattage and connectors; storage interface vs motherboard slots; fan headers."},
                {"heading": "Unknown specifications", "body": "If a specification is unknown, treat it as unverified rather than compatible. Check the manufacturer's datasheet."},
                {"heading": "Physical vs electrical fit", "body": "A part can fit physically and still be incompatible: DDR4 and DDR5 slots look similar but are keyed differently, and an M.2 SATA drive fits an NVMe-only slot but will not work."},
            ],
            "key_terms": [{"term": "Compatibility", "definition": "Physical, electrical and firmware-level agreement between components."}],
        },
        "quiz": [
            {"question": "An ATX motherboard in a Micro-ATX-only case is:", "options": ["Compatible", "Incompatible", "A warning only", "Compatible with a riser"], "answer": 1},
            {"question": "When a specification is unknown you should:", "options": ["Assume it is compatible", "Treat it as unverified and check the datasheet", "Ignore it", "Install it anyway"], "answer": 1},
        ],
    },
    {
        "id": "lesson-13", "order_index": 13, "title": "Computer Troubleshooting",
        "summary": "A systematic method for diagnosing a PC that will not start or boot.",
        "content": {
            "sections": [
                {"heading": "No power at all", "body": "Check the PSU switch, the 24-pin ATX cable, the EPS CPU cable and the front panel power switch connection."},
                {"heading": "Powers on but no display", "body": "Check that the monitor is connected to a working output (GPU if installed, otherwise motherboard with iGPU), that the GPU is fully seated and that its power cables are connected. Check RAM seating."},
                {"heading": "Boots to BIOS but no OS", "body": "Check storage detection: M.2 seating, SATA data and power cables, and boot order."},
                {"heading": "Overheating or shutting down", "body": "Check that the CPU cooler is installed and its fan or pump is connected, and that case fans provide airflow."},
            ],
            "key_terms": [{"term": "No POST", "definition": "System powers on but fails the power-on self-test."}],
        },
        "quiz": [
            {"question": "The computer does nothing when the power button is pressed. First check:", "options": ["The monitor cable", "PSU switch, 24-pin and front panel power switch", "The RAM speed", "The GPU drivers"], "answer": 1},
            {"question": "No display but fans spin. A likely cause is:", "options": ["Missing RAM or unseated GPU", "Wrong case colour", "Too many USB devices", "A slow internet connection"], "answer": 0},
        ],
    },
    {
        "id": "lesson-14", "order_index": 14, "title": "Computer Maintenance",
        "summary": "Keeping a desktop PC clean, cool and reliable over time.",
        "content": {
            "sections": [
                {"heading": "Dust and airflow", "body": "Dust blocks heatsinks and fans. Clean intake filters monthly and blow out dust with short bursts of compressed air while holding fan blades still."},
                {"heading": "Thermal paste", "body": "Thermal paste dries out over several years. If temperatures rise or the cooler is removed, clean and reapply paste."},
                {"heading": "Cable management", "body": "Routing cables behind the motherboard tray improves airflow and makes upgrades easier. Avoid cables touching fan blades."},
                {"heading": "Stability checks", "body": "After any hardware change, verify temperatures, fan speeds and memory detection in the BIOS before daily use."},
            ],
            "key_terms": [{"term": "Preventive maintenance", "definition": "Scheduled cleaning and checks that prevent failures."}],
        },
        "quiz": [
            {"question": "How should you clean a fan?", "options": ["Spin it with compressed air", "Hold the blades still and use short bursts of air", "Wash it with water", "Vacuum it at full power"], "answer": 1},
            {"question": "Why is cable management important?", "options": ["It improves airflow and serviceability", "It increases PSU wattage", "It overclocks the CPU", "It adds RAM capacity"], "answer": 0},
        ],
    },
]

# ---------------------------------------------------------------------------
# Challenges
# ---------------------------------------------------------------------------

CHALLENGES: list[dict] = [
    {
        "id": "challenge-basic-desktop", "title": "Challenge 1: Build a Basic Desktop", "difficulty": "Beginner", "mode": "advanced",
        "time_limit_seconds": 900, "order_index": 1,
        "description": "Assemble a working office desktop: CPU, motherboard, RAM, NVMe SSD, PSU, CPU cooler and case. Connect all required power, cooling and front panel cables, then achieve a successful POST.",
        "conditions": {"required_categories": ["case", "motherboard", "cpu", "cooler", "ram", "storage", "psu"], "require_post": True, "require_boot": False, "max_compatibility_errors": 0, "require_cables": ["atx24", "eps8", "fp_power", "cpu_fan"]},
        "initial_state": {"allowed_components": ["case-cm-q300l", "mb-msi-pro-b760m-a", "mb-asus-tuf-b650-plus", "mb-msi-b550m-pro-vdh", "cpu-intel-i5-13600k", "cpu-amd-r5-7600x", "cpu-amd-r5-5600", "ram-kingston-ddr4-16", "ram-gskill-ddr5-16", "ram-corsair-ddr4-32", "storage-crucial-p3-500", "storage-samsung-990-1tb", "storage-crucial-bx500-1tb", "psu-evga-500-br", "cooler-deepcool-ak400", "cooler-intel-stock", "cooler-cm-hyper-212", "fan-arctic-p12", "paste-arctic-mx6"]},
    },
    {
        "id": "challenge-gaming-build", "title": "Challenge 2: Build a Gaming Computer", "difficulty": "Intermediate", "mode": "advanced",
        "time_limit_seconds": 1200, "order_index": 2,
        "description": "Build a high-performance gaming system with a dedicated graphics card, NVMe storage and adequate cooling and power. Complete the build with zero compatibility errors and pass POST.",
        "conditions": {"required_categories": ["case", "motherboard", "cpu", "cooler", "ram", "gpu", "storage", "psu"], "require_post": True, "require_boot": True, "max_compatibility_errors": 0, "require_gpu": True, "require_cables": ["atx24", "eps8", "fp_power", "cpu_fan"]},
        "initial_state": {"allowed_components": ["case-nzxt-h5-flow", "case-lianli-o11-evo", "case-cm-q300l", "case-cm-nr200", "mb-asus-prime-z790-p", "mb-asus-rog-strix-b760-i", "mb-asus-tuf-b650-plus", "mb-msi-pro-b760m-a", "cpu-intel-i7-14700k", "cpu-amd-r7-7800x3d", "cpu-intel-i5-13600k", "gpu-asus-rtx4060-dual", "gpu-msi-rtx4070s-slim", "gpu-sapphire-rx7600", "gpu-sapphire-rx7900xt-nitro", "gpu-asus-rtx4090-strix", "ram-corsair-ddr5-32", "ram-corsair-ddr4-32", "storage-samsung-990-1tb", "storage-crucial-p3-500", "storage-crucial-bx500-1tb", "psu-corsair-rm750e", "psu-seasonic-gx850", "psu-evga-500-br", "psu-tt-smart-400", "psu-cm-v550-sfx", "cooler-deepcool-ak400", "cooler-nzxt-kraken-240", "cooler-cm-hyper-212", "cooler-noctua-nh-l9i", "fan-arctic-p12", "fan-noctua-nf-a14", "paste-arctic-mx6"]},
    },
    {
        "id": "challenge-fix-computer", "title": "Challenge 3: Fix the Computer", "difficulty": "Intermediate", "mode": "advanced",
        "time_limit_seconds": 900, "order_index": 3,
        "description": "A pre-assembled computer fails to start. Use the diagnostics to find the faults (missing CPU power cable and disconnected RAM), repair the machine and pass POST.",
        "conditions": {"require_post": True, "require_boot": True, "max_compatibility_errors": 0},
        "initial_state": {
            "installed": {
                "case-cm-q300l": {"slot": "case", "rotation": 0},
                "mb-msi-pro-b760m-a": {"slot": "motherboard", "rotation": 0},
                "cpu-intel-i5-13600k": {"slot": "cpu_socket", "rotation": 0},
                "cooler-deepcool-ak400": {"slot": "cpu_cooler", "rotation": 0},
                "ram-kingston-ddr4-16": {"slot": "dimm_2", "rotation": 0},
                "storage-crucial-p3-500": {"slot": "m2_1", "rotation": 0},
                "psu-evga-500-br": {"slot": "psu_bay", "rotation": 0},
            },
            "connections": [
                {"id": "seed-1", "type": "atx24", "from": "psu-evga-500-br", "to": "mb-msi-pro-b760m-a"},
                {"id": "seed-2", "type": "fp_power", "from": "case-cm-q300l", "to": "mb-msi-pro-b760m-a"},
                {"id": "seed-3", "type": "cpu_fan", "from": "cooler-deepcool-ak400", "to": "mb-msi-pro-b760m-a"},
            ],
        },
    },
    {
        "id": "challenge-cable-management", "title": "Challenge 4: Cable Management", "difficulty": "Intermediate", "mode": "practice",
        "time_limit_seconds": 900, "order_index": 4,
        "description": "Every component is installed, but the internal cables are missing. Connect every required power, cooling, data and front panel cable to complete the system and pass POST.",
        "conditions": {"require_post": True, "require_boot": True, "max_compatibility_errors": 0, "require_cables": ["atx24", "eps8", "fp_power", "cpu_fan", "sata_data", "sata_power"]},
        "initial_state": {
            "installed": {
                "case-nzxt-h5-flow": {"slot": "case", "rotation": 0},
                "mb-asus-tuf-b650-plus": {"slot": "motherboard", "rotation": 0},
                "cpu-amd-r5-7600x": {"slot": "cpu_socket", "rotation": 0},
                "cooler-deepcool-ak400": {"slot": "cpu_cooler", "rotation": 0},
                "ram-corsair-ddr5-32": {"slot": "dimm_2", "rotation": 0},
                "gpu-asus-rtx4060-dual": {"slot": "pcie_x16", "rotation": 0},
                "storage-crucial-bx500-1tb": {"slot": "drive_bay_2_5", "rotation": 0},
                "psu-corsair-rm750e": {"slot": "psu_bay", "rotation": 0},
            },
            "connections": [],
        },
    },
    {
        "id": "challenge-compatibility", "title": "Challenge 5: Compatibility Challenge", "difficulty": "Advanced", "mode": "advanced",
        "time_limit_seconds": 900, "order_index": 5,
        "description": "From the full inventory, select and install a fully compatible set of components (no compatibility errors or warnings) and achieve a successful POST with boot.",
        "conditions": {"required_categories": ["case", "motherboard", "cpu", "cooler", "ram", "storage", "psu"], "require_post": True, "require_boot": True, "max_compatibility_errors": 0, "max_compatibility_warnings": 0},
        "initial_state": {},
    },
]

# Fix typo-safe alias: challenge definitions reference "storage-crucial-bx500-1tb" and "storage-crucial-p3-500".
