use strict;use warnings;use Test::More;use FindBin;use lib "$FindBin::Bin/../widgets/stonewall-speedcheck.widget/lib";
use Monitor qw(run_command parse_speed parse_nettop parse_processes group_apps parse_top parse_pressure);use JSON::PP;
my $d=parse_speed('{"dl_throughput":475040000,"ul_throughput":488190000,"responsiveness":1200,"base_rtt":2,"interface_name":"en7"}',0);
ok($d->{ok},'speed success');is($d->{downloadMbps},475.04,'bits to Mbps');is($d->{uploadMbps},488.19,'upload Mbps');is($d->{idleMs},2,'idle ms');is($d->{responsiveness},1200,'RPM');is($d->{interface},'en7','interface');
for my $raw ('{}','bad','[]','{"dl_throughput":0,"ul_throughput":10}','{"dl_throughput":100,"ul_throughput":200,"error_code":1}') {ok(!parse_speed($raw,0)->{ok},'no fake speed on incomplete/error output')}
ok(!parse_speed('{"dl_throughput":100,"ul_throughput":200}',1)->{ok},'nonzero exit rejected');like(parse_speed('',124)->{error},qr/timed out/,'timeout');
my $csv=",bytes_in,bytes_out,\nSafari.11,100000,200000,\nHelper.12,40000,50000,\n,bytes_in,bytes_out,\nSafari.11,1024,2048,\nHelper.12,3072,1024,\nnsurlsessiond.30,100,200,\n";
my $rows=parse_nettop($csv);is(scalar @$rows,3,'second sample process rows');
my %by=map {$_->{pid}=>$_} @$rows;is($by{11}{rx},1024,'deltas not first-sample totals');is($by{12}{tx},1024,'upload delta');
ok(!defined parse_nettop(',bytes_in,bytes_out,'),'one sample unavailable');
is_deeply(parse_nettop(",bytes_in,bytes_out,\n,bytes_in,bytes_out,\n"),[],'empty valid second sample is idle');
my $quoted=parse_nettop(",bytes_in,bytes_out\n,bytes_in,bytes_out\n\"App, Name.9\",10,20\n");is($quoted->[0]{name},'App, Name','quoted CSV name');
my $ps=parse_processes(" 11 1 2.5 1024 /Applications/Safari.app/Contents/MacOS/Safari\n 12 11 1.2 2048 /Applications/Safari.app/Contents/Frameworks/Helper.app/Contents/MacOS/Helper\n 30 1 0.0 512 /usr/libexec/nsurlsessiond\n");
is($ps->{11}{cpu},2.5,'process percent');is($ps->{12}{ppid},11,'parent parsed');
my $apps=group_apps($rows,$ps);is($apps->[0]{name},'Safari','helpers grouped outer app');is($apps->[0]{rx},4096,'group receive sum');is($apps->[0]{tx},3072,'group transmit sum');is($apps->[0]{processes},2,'process count');
is($apps->[1]{name},'nsurlsessiond','system service not attributed to browser');
is(group_apps([{pid=>999,name=>'Unknown',rx=>10,tx=>1}],{})->[0]{name},'Unknown','unknown label retained');
is_deeply(group_apps([{pid=>1,name=>'Idle',rx=>0,tx=>0}],{}),[],'zero rows omitted');ok(!defined group_apps(undef,{}),'unavailable not zero');
my $top=parse_top("CPU usage: 20.0% user, 10.0% sys, 70.0% idle\nPhysMem: 20G used (1G wired), 44G unused.\nCPU usage: 4.0% user, 1.0% sys, 95.0% idle\nPhysMem: 21G used (1G wired), 43G unused.\n");
is($top->{cpuBusy},5,'second CPU sample');is($top->{ramUsed},'21G','latest RAM used');ok(!defined parse_top('CPU usage: 0% user, 0% sys, 100% idle')->{cpuBusy},'no CPU claim without second sample');
is(parse_pressure("1\n"),'normal','pressure normal');is(parse_pressure('2'),'warning','pressure warning');is(parse_pressure('4'),'critical','pressure critical');ok(!defined parse_pressure('95%'),'free memory not mislabeled pressure');
my $run=run_command(2,'/usr/bin/perl','-e','print "fixture"');is($run->{output},'fixture','bounded runner stdout');is($run->{exit},0,'runner exit');
my $timeout=run_command(1,'/usr/bin/perl','-e','sleep 5');is($timeout->{exit},124,'watchdog kills hung command');
# No real networkQuality invocation: hold the real source lock and test rejection.
my $collector="$FindBin::Bin/../widgets/stonewall-speedcheck.widget/collect.pl";
open my $lock,'<',$collector or die $!;flock($lock,6) or die $!;
my $locked=run_command(2,'/usr/bin/perl',$collector);my $locked_data=decode_json($locked->{output});
ok(!$locked_data->{ok},'duplicate speed test refused');like($locked_data->{error},qr/already running/,'lock message');close $lock;
done_testing();
