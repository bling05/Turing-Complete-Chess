# Count the squares inside a quarter circle of radius r, row by row.
# gap tracks how far x is past the circle's edge, so nothing needs multiplying.
r = 20
inside = 0
x = r
y = 0
gap = -r
plot(x, y)
while y < r:
    while x > 0 and gap + 2 * x <= 0:
        gap += 2 * x
        x -= 1
    inside += x
    gap -= 2 * y + 2
    y += 1
