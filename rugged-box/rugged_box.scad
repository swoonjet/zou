// Parametric rugged box with M12 bolted lid
// ------------------------------------------------------------
// Open in OpenSCAD (free, openscad.org). Change the numbers in the
// Customizer panel (Window > Customizer) or at the top of this file.
// F5 = quick preview, F6 = full render, then File > Export > STL.
//
// The lid bolts down onto the body's flange with M12 hex bolts.
// Each M12 nut drops into a hex pocket under the body flange, so
// it can't spin while you tighten the bolt from the top.
// A groove in the body rim takes a gasket cord (round, about 5 mm),
// and a matching tongue on the lid squeezes it to keep water out.
// All sizes are in millimetres.

/* [What to show] */
// assembly = closed box, exploded = pulled apart, body / lid = one part for export
part = "exploded"; // [assembly, exploded, body, lid]
// Draw the bolts, washers and nuts (preview only, not exported)
show_hardware = true;
// How far apart the exploded view spreads the parts
explode_gap = 80; // [0:5:200]

/* [Inside size (the space you get)] */
inner_length = 300; // [100:5:800]
inner_width  = 200; // [80:5:600]
// Inside depth of the bottom part
body_depth   = 150; // [40:5:500]
// Inside depth of the lid
lid_depth    = 45;  // [15:5:200]

/* [Shell] */
wall          = 6;  // [3:0.5:15]
floor_thick   = 7;  // [3:0.5:15]
corner_radius = 18; // [2:1:60]

/* [Flange and bolts] */
// How far the flange sticks out past the wall
flange_width  = 34; // [30:1:60]
body_flange_thick = 10; // [6:1:25]
lid_flange_thick  = 12; // [6:1:25]
// Extra M12 bolts along each long side (corners always get one)
bolts_long_side  = 2; // [0:1:8]
// Extra M12 bolts along each short side
bolts_short_side = 1; // [0:1:6]

/* [Gasket seal] */
gasket_groove_width = 5;   // [2:0.5:10]
gasket_groove_depth = 4;   // [1:0.5:8]
// Gap on each side of the lid tongue
tongue_clearance    = 0.6; // [0:0.1:2]

/* [Rugged extras] */
ribs        = true;
bumper_band = true;
feet        = true;
lid_handle  = true;
handle_height = 40; // [25:1:80]

/* [Hidden] */
$fn = 48;
eps = 0.01;

// ---------- M12 hardware sizes (ISO 4017 bolt, ISO 4032 nut, ISO 7089 washer)
m12_d        = 12;
m12_clear    = 13.5;   // medium clearance hole (ISO 273)
m12_af       = 18;     // across flats of head and nut
m12_head_h   = 7.5;
m12_nut_h    = 10.8;
m12_pitch    = 1.75;
washer_od    = 24;
washer_t     = 2.5;
nut_pocket_af = m12_af + 0.6;   // a bit of room so the nut drops in
nut_pocket_h  = m12_nut_h + 0.6;
boss_h        = nut_pocket_h + 5; // boss under body flange that holds the nut
boss_d        = 32;

// ---------- derived sizes
out_l = inner_length + 2*wall;
out_w = inner_width  + 2*wall;
r_out = corner_radius + wall;
fl_l  = out_l + 2*flange_width;
fl_w  = out_w + 2*flange_width;
fl_r  = r_out + flange_width;
body_h = body_depth + floor_thick;    // floor to flange top
lid_h  = lid_depth + floor_thick;     // lid flange bottom to lid top
bolt_off = flange_width*0.55;         // bolt centre, out from the wall
groove_off = 2;                       // groove starts this far outside the wall face

// Shortest standard bolt that pokes at least 2 threads past the nut
bolt_need = washer_t + lid_flange_thick + body_flange_thick + boss_h + 2*m12_pitch;
std_len = [30,35,40,45,50,55,60,65,70,75,80,90,100,110,120,130,140,150];
bolt_len = [for (l = std_len) if (l >= bolt_need) l][0];

// ---------- checks so silly numbers don't make a broken box
assert(flange_width >= 30, "flange_width must be at least 30 mm to fit an M12 washer and nut");
assert(corner_radius*2 < min(inner_length, inner_width), "corner_radius too big");

// ---------- bolt positions: one on each corner + extras on the straight sides
function bolt_points() =
  let(cx = out_l/2 - r_out, cy = out_w/2 - r_out, rr = r_out + bolt_off,
      d = rr / sqrt(2),
      corners = [for (sx=[-1,1], sy=[-1,1]) [sx*(cx+d), sy*(cy+d)]],
      longs  = [for (i=[1:1:bolts_long_side], sy=[-1,1])
                  [-cx + i*2*cx/(bolts_long_side+1), sy*(out_w/2 + bolt_off)]],
      shorts = [for (i=[1:1:bolts_short_side], sx=[-1,1])
                  [sx*(out_l/2 + bolt_off), -cy + i*2*cy/(bolts_short_side+1)]])
  concat(corners, bolts_long_side > 0 ? longs : [], bolts_short_side > 0 ? shorts : []);

pts = bolt_points();

echo(str("Outside size (closed): ", fl_l, " x ", fl_w, " x ",
         body_h + lid_h, " mm (flange included)"));
echo(str("Hardware: ", len(pts), " x M12 x ", bolt_len,
         " hex bolt (ISO 4017), ", len(pts), " x M12 nut (ISO 4032), ",
         len(pts), " x M12 washer (ISO 7089)"));
echo(str("Gasket cord length about ",
         round(2*(inner_length+inner_width) + 2*PI*(corner_radius+wall+groove_off)), " mm"));

// ---------- helpers
module rrect(l, w, r, h) {
  linear_extrude(h) offset(r) square([l - 2*r, w - 2*r], center = true);
}
module rring2d(l, w, r, from, to) {   // flat ring between two offsets of the inner outline
  difference() {
    offset(r + to)   square([l - 2*r, w - 2*r], center = true);
    offset(r + from) square([l - 2*r, w - 2*r], center = true);
  }
}
module hex(af, h) { cylinder(d = af / cos(30), h = h, $fn = 6); }
module at_bolts() { for (p = pts) translate([p[0], p[1], 0]) children(); }

// ---------- body (bottom part), sits on z = 0, flange top at z = body_h
module body() {
  difference() {
    union() {
      rrect(out_l, out_w, r_out, body_h);                                   // shell
      translate([0, 0, body_h - body_flange_thick])
        rrect(fl_l, fl_w, fl_r, body_flange_thick);                          // flange
      at_bolts() translate([0, 0, body_h - body_flange_thick - boss_h])
        cylinder(d = boss_d, h = boss_h + eps);                              // nut bosses
      if (ribs) ribs_all();
      if (bumper_band) translate([0, 0, floor_thick + 12])
        linear_extrude(14) rring2d(inner_length, inner_width, corner_radius, wall - eps, wall + 5);
      if (feet) for (sx=[-1,1], sy=[-1,1])
        translate([sx*(out_l/2 - r_out), sy*(out_w/2 - r_out), -4])
          cylinder(r1 = r_out*0.8, r2 = r_out*0.9, h = 4 + eps);
    }
    // the inside
    translate([0, 0, floor_thick]) rrect(inner_length, inner_width, corner_radius, body_h);
    // gasket groove in the rim
    translate([0, 0, body_h - gasket_groove_depth])
      linear_extrude(gasket_groove_depth + eps)
        rring2d(inner_length, inner_width, corner_radius,
                wall + groove_off, wall + groove_off + gasket_groove_width);
    // M12 clearance holes and hex nut pockets from underneath
    at_bolts() {
      translate([0, 0, -50]) cylinder(d = m12_clear, h = body_h + 100);
      translate([0, 0, body_h - body_flange_thick - boss_h - eps]) hex(nut_pocket_af, nut_pocket_h);
    }
  }
}

// triangular gussets on the walls, placed between the bolts so the
// nut pockets stay open from underneath
module gusset() {
  z0 = floor_thick + (bumper_band ? 26 : 10);
  z1 = body_h - body_flange_thick;
  hull() {
    translate([-3, -1, z0]) cube([6, 1 + eps, z1 - z0]);
    translate([-3, -1, z1 - 1]) cube([6, flange_width*0.6 + 1, 1 + eps]);
  }
}
module ribs_all() {
  cx = out_l/2 - r_out; cy = out_w/2 - r_out;
  for (i = [0:bolts_long_side], sy = [-1, 1])
    translate([-cx + (i + 0.5)*2*cx/(bolts_long_side + 1), sy*out_w/2, 0])
      rotate(sy > 0 ? 0 : 180) gusset();
  for (i = [0:bolts_short_side], sx = [-1, 1])
    translate([sx*out_l/2, -cy + (i + 0.5)*2*cy/(bolts_short_side + 1), 0])
      rotate(sx > 0 ? -90 : 90) gusset();
}

// ---------- lid, built upside-up: flange bottom at z = 0, top at z = lid_h
module lid() {
  difference() {
    union() {
      rrect(out_l, out_w, r_out, lid_h);                                     // shell
      rrect(fl_l, fl_w, fl_r, lid_flange_thick);                             // flange
      // tongue that presses the gasket
      translate([0, 0, -gasket_groove_depth*0.5])
        linear_extrude(gasket_groove_depth*0.5 + eps)
          rring2d(inner_length, inner_width, corner_radius,
                  wall + groove_off + tongue_clearance,
                  wall + groove_off + gasket_groove_width - tongue_clearance);
      // stiffening ribs across the lid top
      for (i = [-1, 1]) translate([i*out_l/6, 0, lid_h - eps])
        rrect(10, out_w - 2*r_out, 4, 5);
      if (lid_handle) handle();
    }
    translate([0, 0, -eps]) rrect(inner_length, inner_width, corner_radius, lid_h - floor_thick + eps);
    at_bolts() translate([0, 0, -10]) cylinder(d = m12_clear, h = lid_flange_thick + 20);
  }
}

module handle() {
  span = min(140, inner_length*0.6);
  t = 14;
  translate([0, 0, lid_h - eps]) {
    for (sx = [-1, 1]) translate([sx*span/2, 0, 0]) hull() {
      rrect(t*2.2, t*2.2, 6, eps);
      translate([0, 0, handle_height - t]) rrect(t, t, 4, t);
    }
    translate([0, 0, handle_height - t])
      hull() for (sx = [-1, 1]) translate([sx*span/2, 0, 0]) rrect(t, t, 4, t);
  }
}

// ---------- hardware (for looking at, not printing)
module bolt_set() {
  color("silver") {
    // head + washer on top of the lid flange
    translate([0, 0, washer_t]) hex(m12_af, m12_head_h);
    difference() { cylinder(d = washer_od, h = washer_t); translate([0,0,-1]) cylinder(d = 13, h = 5); }
    translate([0, 0, -bolt_len + washer_t]) cylinder(d = m12_d, h = bolt_len);
  }
}
module nut() { color("silver") difference() { hex(m12_af, m12_nut_h); translate([0,0,-1]) cylinder(d = m12_d, h = 20); } }

// ---------- scene
lid_z  = body_h + (part == "exploded" ? explode_gap : 0);
nut_z  = body_h - body_flange_thick - boss_h - (part == "exploded" ? explode_gap/2 : 0);
bolt_z = lid_z + lid_flange_thick + (part == "exploded" ? explode_gap/2 : 0);

if (part == "body") {
  body();
} else if (part == "lid") {
  // flipped so the flat top sits on the print bed
  translate([0, 0, lid_h]) rotate([180, 0, 0]) lid();
} else {
  color("#3d4a2c") body();
  color("#4d5c38") translate([0, 0, lid_z]) lid();
  if (show_hardware) {
    at_bolts() translate([0, 0, bolt_z]) bolt_set();
    at_bolts() translate([0, 0, nut_z]) nut();
  }
}
