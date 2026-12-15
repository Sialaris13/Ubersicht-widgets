use strict;use warnings;use Test::More;use FindBin;use lib "$FindBin::Bin/../widgets/stonewall-powerstore.widget/lib";
use PowerStorage qw(parse_battery parse_cycles parse_df validate_volumes);
my $b=parse_battery("Now drawing from 'AC Power'\n -InternalBattery-0 (id=123) 100%; charged; 0:00 remaining present: true\n");
is($b->{percent},100,'battery percent');is($b->{state},'charged','state');is($b->{source},'AC Power','source');is($b->{present},1,'battery present');
is(parse_battery("Now drawing from 'Battery Power'\n -InternalBattery-0 (id=123) 42%; discharging; 2:00 remaining\n")->{state},'discharging','discharging');
is(parse_battery("Now drawing from 'AC Power'\n")->{present},0,'desktop has no internal battery');
ok(!defined parse_battery('command blocked')->{present},'blocked not no-battery');
ok(!defined parse_battery("-InternalBattery-0 999%; charged;")->{percent},'invalid percentage unavailable');
is(parse_cycles("  \"CycleCount\" = 11\n"),11,'cycle whitelist');ok(!defined parse_cycles('"SerialString" = "PRIVATE"'),'identifier not emitted as metric');
my $df=parse_df("Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk1 1000 800 100 89% /Volumes/My Drive\n");
is($df->{availableBytes},102400,'available bytes');is($df->{usedPercent},89,'preserve df percentage');is($df->{totalBytes},1024000,'total bytes');ok(!defined parse_df('permission denied'),'failed df unavailable');
ok(!defined parse_df('/dev/foo 0 0 0 0% /'),'zero-sized volume unavailable');
is(scalar @{validate_volumes([{label=>'Game Drive',path=>'/Volumes/My Drive'}])},1,'space in path permitted');
for my $bad ([],[{label=>'bad',path=>'relative'}],[{label=>'bad',path=>"/foo\nbar"}]) {eval {validate_volumes($bad)};ok($@,'invalid volume config rejected')}
done_testing();
