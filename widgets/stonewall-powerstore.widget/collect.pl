#!/usr/bin/perl
use strict;use warnings;use FindBin;use lib "$FindBin::Bin/lib";
use PowerStorage qw(run_command parse_battery parse_cycles parse_df validate_volumes);use JSON::PP;use Time::HiRes qw(time);
sub main {
    my $path=__FILE__;$path =~ s/[^\/]+$/config.json/;
    open my $fh,'<',$path or die "Cannot read config.json: $!\n";my $cfg;{local $/;$cfg=decode_json(<$fh>);}close $fh;
    my $volumes=validate_volumes($cfg->{volumes});
    my $r=run_command(3,'/usr/bin/pmset','-g','batt');my $battery=$r->{exit}?{source=>undef,present=>undef,percent=>undef,state=>undef}:parse_battery($r->{output});
    if($battery->{present}) {
        my $i=run_command(3,'/usr/sbin/ioreg','-r','-c','AppleSmartBattery','-l');
        $battery->{cycles}=$i->{exit}?undef:parse_cycles($i->{output});
        # Raw ioreg data (including device identifiers) is never emitted or saved.
    }
    my @storage;
    for my $v (@$volumes) {
        my $metrics;
        if(-e $v->{path}) {my $s=run_command(3,'/bin/df','-kP',$v->{path});$metrics=$s->{exit}?undef:parse_df($s->{output});}
        push @storage,{label=>$v->{label},metrics=>$metrics};
    }
    print encode_json({version=>'0.1.0',battery=>$battery,volumes=>\@storage,completedTime=>time});
}
main() unless caller;1;
