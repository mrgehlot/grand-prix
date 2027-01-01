#!/bin/sh
# Spa-Francorchamps layout and surroundings from OpenStreetMap (ODbL), through the public Overpass API.
curl -sS --max-time 120 -A "track-data-script/1.0" --data-urlencode 'data=[out:json][timeout:90];
(way["highway"="raceway"](50.42,5.945,50.455,5.995);
 way["building"](50.42,5.945,50.455,5.995);
 way["natural"](50.42,5.945,50.455,5.995);
 way["landuse"](50.42,5.945,50.455,5.995);
 relation["landuse"="forest"](50.42,5.945,50.455,5.995);
 way["barrier"](50.42,5.945,50.455,5.995);
 way["leisure"](50.42,5.945,50.455,5.995);
 way["surface"~"gravel|sand"](50.42,5.945,50.455,5.995););
out geom tags;' https://overpass-api.de/api/interpreter
